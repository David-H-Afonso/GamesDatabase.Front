# Companion consent and connected PCs

The API is disabled by default (`Companion__Enabled`), and GDB has no screen for
the sessions yet.

An approved PC stays connected until it goes unused for a year, its owner removes
it in Preferences, or it is disconnected from the PC. Preferences lists the
connected PCs; the section is hidden when the API answers 404.

GDB Companion opens the protected route
`/integrations/companion/authorize` using the installation's normal web address
(and router mode). This is a front-end convention, not a published OAuth endpoint:
the API contract currently specifies the JSON approval but not this web URL.
The query has exactly one each of `client_id`, `redirect_uri`, `state`,
`code_challenge`, `code_challenge_method`, `scope`, and `device_name`. Use
`gdb-companion`, PKCE `S256`, and an explicit
`http://127.0.0.1:{port}/oauth/callback`; bind the ephemeral port first.
Allowed scope values are `sessions.write`, `sessions.read`,
`catalog.match.read`, and `games.create`, space-separated and without duplicates.
Companion requests `sessions.write catalog.match.read games.create`. When
`sessions.read` is requested, its canonical position is second.

The URL must never contain a PKCE verifier, access token, refresh token or web
JWT. Unknown or repeated parameters are rejected; they are not forwarded through
login. State and the PKCE challenge are public request parameters. Approval and
denial use the authenticated API JSON contract; navigation occurs only for its
expected result on the exact requested callback and state. The API's one-use
authorization code necessarily appears in the callback URL. The client must
validate state and exchange the code with its verifier.

Only the exact Household and Companion consent paths are retained for Steam
login, and Companion retains only its allowed query parameters. If a response
arrives after an account, session or request change it is not followed. The
consent page is not in the menu.
