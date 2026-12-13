# Privacy

- **What is processed:** the request text you paste, and any client reply you paste into _Client replied?_, only to build the review. Turn on _Mask contact details_ to replace emails and phone numbers with `[email]` and `[phone]` in both, first.
- **Nothing stored on the server.** No database. The API response is marked `no-store`. Request and reply text are never logged: the logger can only record route, timing, status, mode, item count and an error code (tested).
- **AI provider.** The deployed site sends the text, as data to analyse, to Google Gemini (free tier). Without a model key BriefReady runs on its own rules only and nothing goes to a third party. Free tiers may keep submitted text and use it to improve their products; check the provider's terms before enabling it, and mask contact details.
- **Drafts stay in your browser** (`localStorage`), so a reload doesn't lose your work. _Clear_ removes them.
- **Nothing is sent for you.** You copy the brief and questions yourself.
- **Test data:** the eval test set contains only synthetic requests and the spec samples; no real client data.
