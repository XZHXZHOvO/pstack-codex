## Check service tier separately

Check whether `spawn_agent` actually exposes `service_tier`. A model listing can advertise tiers even when the tool cannot set one. Omit the field unless the user authorizes the tier and both model and tool support it. Never change global settings or infer a tier from a model suffix, reasoning effort or response time.

If unavailable, report the limitation and proceed with host defaults only when acceptable. A child request can inherit a parent tier even with no override. Distinguish the requested tier from any observed request value and report missing evidence as unverified. A request alone cannot confirm delivered service or billing.
