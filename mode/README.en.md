# Meeting Crew · AI meeting assistant

![Meeting Crew illustrated cover](assets/screenshots/meeting-crew-market-cover.jpg)

Run a project sync, a product review, or an interview inside DeepSeek Harness. Meeting Crew turns the conversation into a timestamped transcript. Keep it open while you ask AI about the discussion, then revisit the decisions and next steps after the meeting.

[Prebuilt release](https://github.com/Violet-Amethyst/meeting-crew/releases/tag/v0.8.0) · [Illustrated setup guide](https://github.com/Violet-Amethyst/meeting-crew#首次配置) · [简体中文](README.md)

## From live discussion to meeting notes

| Stage | What you can do |
| --- | --- |
| **Live transcription** | Capture microphone or system audio, follow color-coded speaker labels, and play back a moment from its timestamp. |
| **In-meeting assistance** | Keep the transcript above your AI chat in an adjustable split view. Ask about what was said or check suggested replies. |
| **Meeting recap** | Review decisions and next steps, then export the recording as WAV and the transcript as TXT. |

![Split view showing a speaker-labeled transcript above the AI chat](assets/screenshots/meeting-split.png)

*The screenshots use a fictional meeting.* [Transcript](assets/screenshots/meeting-transcript.png) · [Meeting notes](assets/screenshots/meeting-summary.png) · [Speech provider settings](assets/screenshots/provider-setup.png)

## Install and set up

The v0.8.0 public preview has been tested on DSH Web `0.2.2-rc.5`.

```sh
dsh plugin --profile web add https://github.com/Violet-Amethyst/meeting-crew/releases/download/v0.8.0/dsh-meeting-mode-0.8.0.tgz
```

Restart DeepSeek Harness and open **Meeting mode** from the sidebar. Select a speech provider and save your credentials. Configure a model in **Settings → Models** for AI assistance and summaries. [Setup screenshots and credentials](https://github.com/Violet-Amethyst/meeting-crew#首次配置)

Recordings and transcripts are stored locally. Audio is sent to the selected speech provider. AI assistance and summaries send relevant text to the configured model provider.
