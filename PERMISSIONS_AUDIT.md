# Worky permissions review — 2026-10-07

## Effective policy

| Data | Ordinary member | Admin view |
| --- | --- | --- |
| Lab issue | Reporter or member of receiving department | All |
| Respond to issue | Receiving department only | All |
| Project | Creator, explicit member, or a required/invited department | All |
| Private project task | Explicit project member | All |
| Public or organization-wide task | All signed-in members | All |
| Department file | Members of that department | All |
| Department meeting | Members of any receiving department | All |
| Heads meeting | Department head or deputy head | All |
| User/admin management | No access | Existing role and year-head checks |

User view is the administrator's own account with effective role MEMBER. It
preserves their actual department/project memberships, and does not impersonate
another person. The original role comes from the authenticated server session;
the preference cookie can only reduce privilege, never grant it.

## Findings corrected

- Issue and project list/detail/search queries lacked read authorization.
- Empty project membership gave access to every private task (including totals
  and calendar); removed this fallback.
- Related-project pickers and forged join requests exposed unrelated projects.
- Project details could show private tasks to non-members of the project.
- Central file listings exposed published files from unrelated departments.
- Activity logs and historical task/project/issue notifications retained titles
  after access was lost; they now recheck their current targets. Missing targets
  fail closed for ordinary users.
- Discord task/project autocomplete/calendar/meeting commands did not require a
  linked web identity. They now use current active account memberships and the
  same predicates; a private reply is not treated as authorization.
- HEADS meetings were visible to all members; restricted to heads/deputies.
- Shared Discord meeting reminders now contain ALL-scope meetings only.
- Missing document download routes now check authorization before reading bytes,
  reject traversal or resolved paths outside uploads, and use private/no-store.
- Hard-deleted accounts no longer retain old JWT privileges. Suspended accounts
  lose admin claims, and server actions reject deleted sessions explicitly.

## Admin usability

- Route changed to `/lab-ops-7c92d4`; `/admin` is not a route or redirect.
  The URL is not an access credential; server authorization still applies.
- Overview uses project progress cards rather than a wide table; navigation wraps
  on phones, and member creation is collapsed by default.
- Persistent Admin/User controls are available to real administrators only.

## Validation and limits

`npm run build` passed. Regression scripts cover outsider vs receiving department,
reporter, invited member, creator and admin; direct detail URL denial; forbidden
join/edit/respond actions; scoped search/activity/notifications/downloads;
admin-view session reduction and forged-cookie non-escalation; profile role
authority; project approval conflict/rollback; and issue response validation.

DB boundaries in these tests use fixtures; they do not prove production SQL,
real-account browser flows or Discord delivery. VPN/SSH was unavailable during
this review. Production deployment and desktop/mobile visual acceptance remain
pending until the VM is reachable.

Membership policy follows current departments. Users can change their own
department because that was explicitly requested earlier; joining a department
therefore grants its issue/file visibility. Public tasks intentionally remain
visible to everyone signed in. These are product rules, not private-task bypasses.

Deployment must retire the old `src/app/(app)/admin` directory after a backup
if the server copies source with rsync without `--delete`, so future server-side
builds cannot restore the old route. Existing legacy meeting notifications
without a target ID are hidden in ordinary-user view; new notifications contain
the meeting ID so current access can be checked.
