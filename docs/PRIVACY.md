# Privacy

- **What is processed:** the request text you paste, only to build the review. Turn on _Mask contact details_ to replace emails and phone numbers with `[email]` and `[phone]` first.
- **Nothing stored on the server.** No database. The API response is marked `no-store`. Request text is never logged: the logger can only record route, timing, status, mode, item count and an error code (tested).
- **No third party by default.** BriefReady runs on its own rules. If the site owner sets a free model key (Google Gemini or OpenRouter), the text is also sent to that provider as data to analyse. Free tiers may keep submitted text and use it to improve their products; check the provider's terms before enabling it, and mask contact details.
- **Drafts stay in your browser** (`localStorage`), so a reload doesn't lose your work. _Clear_ removes them.
- **Nothing is sent for you.** You copy the brief and questions yourself.
- **Test data:** the eval test set contains only synthetic requests and the spec samples; no real client data.
