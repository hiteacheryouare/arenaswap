# Changelog

> **Two or three sentences per entry. No sub-headings, no tables, no coverage sections.**
> Say what changed and the one thing about it worth knowing later — the code, the tests and the
> git history hold everything else. An entry that wants more than that wants an issue or a source
> comment instead. Do not match the length of whatever you see below; match this rule.
>
> Earlier entries live in `changelog/`, one file per version.

## Multiview boxes stay signed in to Xfinity — 2026-12-21

A box could freeze and then show Xfinity's sign-in page, because frames nested inside an extension page never get a site's `SameSite=Lax` cookies and Xfinity checks the login from one. The Chrome and Edge builds now hold the `cookies` permission, which warns nothing and reads nothing until Multiview's optional site access is granted, and `utils/multiviewCookies.ts` sets the Cookie header on frame requests inside the Multiview tab only, to the boxed sites' own cookies.
