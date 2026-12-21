"""Publish the tested release snapshot. Run from the workflow checkout on Ubuntu."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile


def run(*cmd, cwd=None):
    return subprocess.check_output(cmd, cwd=cwd, text=True).strip()


def stage(archive, package, version):
    # The read-only build job supplies data only. Never run scripts from the artifact.
    with tarfile.open(archive, "r:gz") as tar:
        for member in tar:
            path = Path(member.name)
            if (not (member.isfile() or member.isdir()) or
                    any(part.lower() in ("..", ".git") for part in path.parts) or
                    not (path.is_relative_to("dist/pstack-codex") or
                         path == Path(".agents/plugins/marketplace.json"))):
                raise ValueError(f"Unexpected artifact entry: {path}")
            if member.isfile():
                dst = package / path
                dst.parent.mkdir(parents=True, exist_ok=True)
                with dst.open("xb") as out:
                    shutil.copyfileobj(tar.extractfile(member), out)
                dst.chmod(0o755 if member.mode & 0o111 else 0o644)
    shutil.copyfile("INSTALL.md", package / "INSTALL.md")
    market = json.loads((package / ".agents/plugins/marketplace.json").read_text())
    plugin = package / "dist/pstack-codex"
    manifest = plugin / ".codex-plugin/plugin.json"
    data = json.loads(manifest.read_text())
    if (market["name"] != "pstack-xzh" or data["name"] != "pstack" or
            not any(p["name"] == "pstack" and p["source"] == {
                "source": "local", "path": "./dist/pstack-codex"
            } for p in market["plugins"]) or not (plugin / "LICENSE").is_file() or
            not (plugin / "skills/setup-pstack/SKILL.md").is_file()):
        raise ValueError("Missing or inconsistent Pstack marketplace files")
    # The adapter can ship independently of the upstream version in upstream.lock.
    if data["version"] != version:
        data["version"] = version
        manifest.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def publish_assets(package, repo, tag, version, assets):
    base = f"pstack-xzh-{version}"
    archive = package.parent / (base + ".zip")
    sums = package.parent / "SHA256SUMS.txt"
    files = {f"{base}/{f.relative_to(package)}": f for f in package.rglob("*") if f.is_file()}
    missing = []
    for file in (archive, sums):
        if file.name in assets:
            run("gh", "release", "download", tag, "-R", repo, "--pattern", file.name,
                "--dir", file.parent)
        else:
            missing.append(file)
    if archive in missing:
        with zipfile.ZipFile(archive, "x", zipfile.ZIP_DEFLATED) as z:
            for name in sorted(files):
                z.write(files[name], name)
    # On retry preserve published assets. Earlier versions had different install notes.
    with zipfile.ZipFile(archive) as z:
        names = sorted(i.filename for i in z.infolist() if not i.is_dir())
        if names != sorted(files):
            raise ValueError("Release ZIP file list differs from the tested snapshot")
        for name, file in files.items():
            if file == package / "INSTALL.md":
                continue
            mode = z.getinfo(name).external_attr >> 16
            if z.read(name) != file.read_bytes() or (mode ^ file.stat().st_mode) & 0o111:
                raise ValueError(f"Release ZIP differs at {name}")
    checksum = f"{hashlib.sha256(archive.read_bytes()).hexdigest()}  {archive.name}\n"
    if sums in missing:
        sums.write_text(checksum)
    elif sums.read_text().strip() != checksum.strip():
        raise ValueError("Existing SHA256SUMS.txt differs from the ZIP")
    if missing:
        run("gh", "release", "upload", tag, "-R", repo, *missing)


def publish_branch(package, repo, tag, source):
    def git(*args):
        return run("git", *args, cwd=package)

    ref = "refs/heads/marketplace"
    remote = f"https://github.com/{repo}.git"
    git("init", "-q", "-b", "marketplace")
    git("config", "user.name", "github-actions[bot]")
    git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com")
    git("config", "credential.helper", "!gh auth git-credential")
    if git("ls-remote", "--heads", remote, ref):
        git("fetch", "--no-tags", "--depth=1", remote, ref)
        git("update-ref", ref, "FETCH_HEAD")
    git("add", "-f", "--", ".agents/plugins/marketplace.json", "dist/pstack-codex", "INSTALL.md")
    if not git("diff", "--cached", "--name-only"):
        print(f"marketplace already matches {tag}")
        return
    git("commit", "-q", "-m", f"Publish Pstack {tag} from {source}")
    latest = json.loads(run("gh", "api", f"repos/{repo}/releases/latest"))
    if latest["tag_name"] != tag:
        raise ValueError("Latest release changed during publication")
    git("push", remote, f"HEAD:{ref}")


def main():
    repo, tag, source = (os.environ[k] for k in ("GITHUB_REPOSITORY", "TAG", "SOURCE_SHA"))
    if not re.fullmatch(r"v?\d+\.\d+\.\d+", tag) or not re.fullmatch(r"[a-f0-9]{40}", source):
        raise ValueError("Expected a stable X.Y.Z or vX.Y.Z tag and a commit SHA")
    release = json.loads(run("gh", "api", f"repos/{repo}/releases/latest"))
    if release["tag_name"] != tag or release["prerelease"] or release["draft"]:
        raise ValueError("This is no longer the latest stable release")
    version = tag.lstrip("v")
    with tempfile.TemporaryDirectory() as tmp:
        package = Path(tmp) / "package"
        stage(sys.argv[1], package, version)
        publish_assets(package, repo, tag, version, {a["name"] for a in release["assets"]})
        publish_branch(package, repo, tag, source)


if __name__ == "__main__":
    main()
