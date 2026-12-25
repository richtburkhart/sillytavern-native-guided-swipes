# Native guided swipes for SillyTavern

Native swipe generation using the active model/settings, keeping the original selected response as an alternate. Guided revision supplies the previous response only to the replacement generation. Guided regeneration requests a substantially different response. The four-button unified toolbar is unchanged apart from the temporary retry guidance indicator.

0.1.8 is a gated disposable-chat candidate. Carrying narrative direction is optional and lasts five subsequent accepted Narrator responses in the current open chat session. Retries of those responses do not consume extra turns. The instruction is transient, ignored by lore scanning, excluded from quiet requests, and cleared on chat change or reload or if the source response/prefix changes. It does not write transcript, metadata, story state, lore, memories, settings or browser storage. The Retry menu permits early clearing. It does not perform additional model requests.
