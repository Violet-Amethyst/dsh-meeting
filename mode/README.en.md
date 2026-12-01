# Meeting Crew · AI meeting assistant

![Meeting Crew illustrated cover for DeepSeek Harness. Live transcripts, AI Q&A, and meeting notes.](assets/screenshots/meeting-crew-market-cover-en.jpg)

`English / 简体中文` · `Meeting assistant` · `Live transcription` · `Speaker labels` · `Meeting notes`

Run a project sync, a product review, or an interview inside DeepSeek Harness. Meeting Crew turns the conversation into a timestamped transcript. Keep it open while you ask AI about the discussion, then revisit the decisions and next steps after the meeting.

[Prebuilt release](https://github.com/Violet-Amethyst/meeting-crew/releases/tag/v0.8.1) · [简体中文](README.md)

## From live discussion to meeting notes

| Stage | What you can do |
| --- | --- |
| **Live transcription** | Capture microphone or system audio, follow color-coded speaker labels, and play back a moment from its timestamp. |
| **In-meeting assistance** | Keep the transcript above your AI chat in an adjustable split view. Ask about what was said or check suggested replies. |
| **Meeting recap** | Review decisions and next steps, then export the recording as WAV and the transcript as TXT. |

![Split view showing a speaker-labeled transcript above the AI chat](assets/screenshots/meeting-split.png)

*The screenshots show a fictional meeting in the Chinese interface.* [Transcript](assets/screenshots/meeting-transcript.png) · [Meeting notes](assets/screenshots/meeting-summary.png) · [Speech provider settings](assets/screenshots/provider-setup.png)

## English and Chinese

The interface follows the display language set in DeepSeek Harness. In **Meeting controls**, choose **English** or **Chinese** for transcription when your speech provider supports it. New summaries use the selected meeting language. With **Auto**, Meeting Crew uses the predominant language of the transcript to choose between English and Simplified Chinese.

## Install and set up

Use the prebuilt preview with DSH Web `0.2.2-rc.5`.

```sh
dsh plugin --profile web add https://github.com/Violet-Amethyst/meeting-crew/releases/download/v0.8.1/dsh-meeting-mode-0.8.1.tgz
```

Restart DeepSeek Harness and open **Meeting mode** from the sidebar. Create a meeting and complete these two settings:

1. **Speech provider.** Open **Meeting controls → Speech provider**. Pick a provider, get the requested credentials from its console, and choose **Save and enable**. [Speech provider setup screenshot](https://github.com/Violet-Amethyst/meeting-crew/blob/main/docs/assets/setup-speech.png)
2. **DeepSeek model.** Create an API key in the [DeepSeek API console](https://platform.deepseek.com/api_keys). In the main Harness workspace, open **Settings → Models**, enter the key for **DeepSeek (deepseek-official)**, and save it. Send a message in Harness to confirm the model works. [Model setup screenshot](https://github.com/Violet-Amethyst/meeting-crew/blob/main/docs/assets/setup-deepseek.png)

Choose an audio source and transcription language, then select **Start meeting**. When you end the meeting, open **Summary** to review the notes.

Recordings and transcripts are stored locally. Audio is sent to the selected speech provider. AI assistance and summaries send relevant text to the configured model provider.
