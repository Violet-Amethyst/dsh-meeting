window.__ModuleLoader__.load({id:'dsh-meeting-mode',factory:(require)=>{const module={exports:{}};const exports=module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// mode/src/client.tsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply3,
  inject: () => inject,
  isDeletable: () => isDeletable,
  isMeeting: () => isMeeting,
  launchedAsMeetingApp: () => launchedAsMeetingApp,
  name: () => name
});
module.exports = __toCommonJS(client_exports);
var import_react14 = require("react");
var import_dsh_client_ui_primitives8 = require("@deepseek-ai/dsh-client-ui-primitives");

// mode/src/panels.ts
var NAV_LIMITS = { min: 180, max: 420 };
var CONTROLS_LIMITS = { min: 260, max: 600 };
var MAIN_MIN_WIDTH = 360;
var storageKey = (name2) => `dsh-meeting:panel:${name2}`;
var SPLIT_MIN = 25;
var SPLIT_MAX = 75;
var SPLIT_DEFAULT = 50;
var splitKey = "dsh-meeting:split-height";
function clampSplitHeight(percent) {
  return Number.isFinite(percent) ? Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, Math.round(percent))) : SPLIT_DEFAULT;
}
function readSplitHeight() {
  try {
    const stored = globalThis.localStorage?.getItem(splitKey);
    return stored ? clampSplitHeight(Number(stored)) : SPLIT_DEFAULT;
  } catch {
    return SPLIT_DEFAULT;
  }
}
function writeSplitHeight(percent) {
  try {
    globalThis.localStorage?.setItem(splitKey, String(percent));
  } catch {
  }
}
function clampPanelWidth(width, limits, current, mainWidth) {
  const available = current + mainWidth - MAIN_MIN_WIDTH;
  return Math.round(Math.max(limits.min, Math.min(width, limits.max, available)));
}
function parsePanelLayout(text, limits) {
  let value;
  try {
    value = JSON.parse(text ?? "{}");
  } catch {
    return { collapsed: false };
  }
  if (typeof value !== "object" || value === null) return { collapsed: false };
  const { width, collapsed } = value;
  const usable = typeof width === "number" && Number.isFinite(width) && width >= limits.min && width <= limits.max;
  return { ...usable ? { width } : {}, collapsed: collapsed === true };
}
function readPanelLayout(name2, limits) {
  let text = null;
  try {
    text = globalThis.localStorage?.getItem(storageKey(name2)) ?? null;
  } catch {
  }
  return parsePanelLayout(text, limits);
}
function writePanelLayout(name2, layout) {
  try {
    globalThis.localStorage?.setItem(storageKey(name2), JSON.stringify(layout));
  } catch {
  }
}

// mode/src/SplitDivider.tsx
var import_react = require("react");
var import_jsx_runtime = require("react/jsx-runtime");
function SplitDivider({ label, controls, value, resize, save }) {
  const drag = (0, import_react.useRef)(null);
  function heightAt(event, current) {
    return clampSplitHeight(current.start + 100 * (event.clientY - current.y) / current.height);
  }
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "div",
    {
      className: "meeting-split-handle",
      role: "separator",
      tabIndex: 0,
      "aria-orientation": "horizontal",
      "aria-label": label,
      "aria-controls": controls,
      "aria-valuemin": SPLIT_MIN,
      "aria-valuemax": SPLIT_MAX,
      "aria-valuenow": value,
      title: label,
      onPointerDown: (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        const handle = event.currentTarget;
        const bar = handle.parentElement;
        const height = bar.parentElement.getBoundingClientRect().height - bar.getBoundingClientRect().height;
        if (height <= 0) return;
        event.preventDefault();
        handle.focus({ preventScroll: true });
        handle.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, y: event.clientY, height, start: value };
        handle.dataset.dragging = "true";
      },
      onPointerMove: (event) => {
        const current = drag.current;
        if (current?.id === event.pointerId) resize(heightAt(event, current));
      },
      onPointerUp: (event) => {
        const current = drag.current;
        if (current?.id !== event.pointerId) return;
        drag.current = null;
        delete event.currentTarget.dataset.dragging;
        save(heightAt(event, current));
      },
      onLostPointerCapture: (event) => {
        const current = drag.current;
        if (current?.id !== event.pointerId) return;
        drag.current = null;
        delete event.currentTarget.dataset.dragging;
        resize(current.start);
      },
      onDoubleClick: () => save(SPLIT_DEFAULT),
      onKeyDown: (event) => {
        let next;
        switch (event.key) {
          case "ArrowUp":
            next = value - 5;
            break;
          case "ArrowDown":
            next = value + 5;
            break;
          case "Home":
            next = SPLIT_MIN;
            break;
          case "End":
            next = SPLIT_MAX;
            break;
          default:
            return;
        }
        event.preventDefault();
        save(clampSplitHeight(next));
      }
    }
  );
}

// packages/meeting-controller/src/client/index.ts
var import_cordis2 = require("@deepseek-ai/cordis");

// packages/meeting-controller/src/client/model.ts
var import_dsh_client_store = require("@deepseek-ai/dsh-client-store");

// ../deepseek-harness/packages/typert/protocol/lib/index.js
var import_cordis = require("@deepseek-ai/cordis");
var RemoteError = class extends Error {
  code;
  details;
  /** Structural marker: cross-realm/bundle identification never uses instanceof. */
  isDSHRemoteError = true;
  /**
  * @param code - stable failure code declared in {@link RemoteErrorDetailsMap}.
  * @param message - human diagnostic carried across the wire.
  * @param details - structured payload typed by the code.
  * @param options - standard Error options (`cause` survives in-process only).
  */
  constructor(code, message, details, options) {
    super(message, options);
    this.code = code;
    this.details = details;
    this.name = "RemoteError";
  }
};
function remoteErrorOf(value) {
  if (typeof value === "object" && value !== null && value.isDSHRemoteError === true && typeof value.code === "string") return value;
}

// packages/meeting-controller/src/client/uplink.ts
var MEETING_AUDIO_PATH = "/api/meeting.audio";
function audioUplinkUrl(origin, options) {
  const url2 = new URL(MEETING_AUDIO_PATH, origin);
  url2.protocol = url2.protocol === "https:" ? "wss:" : "ws:";
  url2.searchParams.set("sessionId", options.sessionId);
  url2.searchParams.set("meetingId", options.meetingId);
  url2.searchParams.set("source", options.source);
  return url2.href;
}
var AudioUplinkSocket = class {
  /**
   * @param url - uplink URL from {@link audioUplinkUrl}.
   * @param options - bounds and phase observer.
   * @param connect - socket factory; the default is the page's `WebSocket`.
   */
  constructor(url2, options, connect = (target) => new WebSocket(target)) {
    this.options = options;
    this.socket = connect(url2);
    this.socket.binaryType = "arraybuffer";
    this.socket.addEventListener("open", () => {
      this.phase = "open";
      options.onPhase("open");
    });
    this.socket.addEventListener("close", (event) => {
      if (this.phase === "closed") return;
      this.phase = "closed";
      options.onPhase("closed", event.reason === "" ? String(event.code) : event.reason);
    });
  }
  options;
  socket;
  phase = "connecting";
  /** Frames dropped for backpressure or before the socket opened. */
  dropped = 0;
  /**
   * Send one PCM16 frame or drop it when the socket is not open or is backed up.
   * @param pcm16 - mono 16 kHz PCM16 samples.
   */
  send(pcm16) {
    if (this.phase !== "open" || this.socket.bufferedAmount > this.options.maxBufferedBytes) {
      this.dropped += 1;
      return;
    }
    this.socket.send(pcm16);
  }
  /** Close the socket; further sends are dropped. */
  close() {
    if (this.phase === "closed") return;
    this.phase = "closed";
    this.socket.close(1e3, "capture stopped");
    this.options.onPhase("closed", "capture stopped");
  }
};

// packages/meeting-controller/src/client/model.ts
var MEETING_RECORDING_PATH = "/api/meeting.recording";
var MeetingViewError = class extends RemoteError {
  constructor(issue2, message = issue2) {
    super("meeting/view", message, { issue: issue2 });
  }
};
var MeetingView = class {
  /**
   * @param sessionId - Session owning the meeting.
   * @param remote - typed meeting Remote operations.
   * @param gateway - reconnecting stream factory.
   * @param options - origin and uplink bounds.
   */
  constructor(sessionId, remote, gateway, options) {
    this.sessionId = sessionId;
    this.remote = remote;
    this.gateway = gateway;
    this.options = options;
  }
  sessionId;
  remote;
  gateway;
  options;
  /** Observable meeting state for this Session. */
  state = (0, import_dsh_client_store.createSnapshotStore)({ phase: "idle", connected: false, partials: [], uplinks: {} });
  lifetime = new AbortController();
  stream;
  uplinks = /* @__PURE__ */ new Map();
  retries = /* @__PURE__ */ new Map();
  mounted = 0;
  detaching = /* @__PURE__ */ new Set();
  /**
   * Attach one DOM occupant; the first attachment opens the follow stream.
   * @returns a detach callback; the last detachment closes the stream but not the meeting.
   */
  mount() {
    this.mounted += 1;
    if (this.mounted === 1) this.connect();
    let detached = false;
    return () => {
      if (detached) return;
      detached = true;
      this.mounted -= 1;
      if (this.mounted === 0) this.detach();
    };
  }
  /**
   * Load providers and defaults; failures are reported in `error`.
   * @returns after the environment settles.
   */
  async loadEnvironment() {
    try {
      const environment = valueOf(await this.remote.environment());
      this.patch({ environment });
    } catch (error51) {
      this.fail(error51);
    }
  }
  /**
   * Enroll (or re-enroll) the harness user's voice for mic-channel verification. Not part of the
   * recording state machine — the caller owns its own enrollment status, the same way credential
   * status is owned by the panel that reads it.
   * @param providerId - registered voiceprint provider id, from `MeetingEnvironment.voiceprintProviderId`.
   * @param clip - reference clip, mono 16 kHz signed 16-bit little-endian PCM, base64-encoded.
   * @param language - target reference slot. Omission retains the legacy shared-reference behavior.
   * @throws when the Host rejects the enrollment (no voiceprint seam, unregistered provider, or a transport failure).
   */
  async enrollVoice(providerId, clip, language) {
    const request = { providerId, clip, ...language === void 0 ? {} : { language } };
    valueOf(await this.remote.enrollVoice(request));
  }
  /**
   * @returns whether `enrollVoice` has succeeded at least once on this deployment.
   * @throws on a transport failure.
   */
  async voiceEnrolled() {
    return valueOf(await this.remote.voiceEnrolled());
  }
  /** Read the saved reference slots, keeping compatibility with the older boolean API. */
  async voiceprintStatus() {
    if (this.remote.voiceprintStatus === void 0) {
      return { legacy: await this.voiceEnrolled(), zh: false, en: false };
    }
    return valueOf(await this.remote.voiceprintStatus());
  }
  /**
   * @returns this Session's saved recordings, oldest first; the caller owns any list it renders.
   * @throws on a transport failure.
   */
  async recordings() {
    return valueOf(await this.remote.recordings(this.sessionId));
  }
  /**
   * @param meetingId - a saved recording of this Session.
   * @returns the same-origin URL that downloads its WAV through the authenticated `/api` route.
   */
  recordingUrl(meetingId) {
    const url2 = new URL(MEETING_RECORDING_PATH, this.options.origin);
    url2.searchParams.set("sessionId", this.sessionId);
    url2.searchParams.set("meetingId", meetingId);
    return url2.href;
  }
  /**
   * Start a meeting and open one uplink per enabled source.
   * @param request - provider, language, and sources.
   * @returns after the Host accepted or refused the meeting.
   */
  async start(request) {
    const current = this.state.getSnapshot();
    if (current.phase === "starting" || current.phase === "recording" || current.phase === "stopping") return;
    this.patch({ phase: "starting", error: void 0, issue: void 0, partials: [] });
    try {
      const info = valueOf(await this.remote.start(this.sessionId, request, this.lifetime.signal));
      if (this.lifetime.signal.aborted) return;
      this.patch({ info, phase: "recording" });
      for (const source of ["mic", "others"]) if (request.sources[source]) this.openUplink(source);
    } catch (error51) {
      this.fail(error51);
    }
  }
  /**
   * Stop the recording meeting and close its uplinks.
   * @returns after the Host logged the stop or refused.
   */
  async stop() {
    const info = this.state.getSnapshot().info;
    if (info === void 0 || this.state.getSnapshot().phase !== "recording") return;
    this.patch({ phase: "stopping" });
    this.closeUplinks();
    try {
      const stopped = valueOf(await this.remote.stop(this.sessionId, info.id));
      this.patch({ info: stopped, phase: "stopped", partials: [] });
    } catch (error51) {
      this.fail(error51);
    }
  }
  /**
   * Ask the Host to re-transcribe a stopped meeting's saved recording; the outcome arrives as logged events.
   * @param meetingId - the meeting to re-transcribe; omitted means the meeting this view just stopped.
   * @param provider - whole-file provider id to try first; omission uses the Host's default.
   * @returns after the Host accepted the job or refused it; a refusal is reported in state.
   */
  async refine(meetingId, provider) {
    const info = this.state.getSnapshot().info;
    const id = meetingId ?? (this.state.getSnapshot().phase === "stopped" ? info?.id : void 0);
    if (id === void 0) return;
    const remote = this.remote;
    try {
      valueOf(await remote.refineMeeting(this.sessionId, { meetingId: id, ...provider === void 0 ? {} : { provider } }));
    } catch (error51) {
      this.fail(error51);
    }
  }
  /** Reopen the follow stream after a reported disconnection; a no-op while nothing is mounted. */
  reconnect() {
    if (this.mounted > 0) this.connect();
  }
  /**
   * Send one captured frame to its source's uplink; frames without an open uplink are dropped.
   * @param source - which capture produced the frame.
   * @param pcm16 - mono 16 kHz PCM16 samples.
   */
  send(source, pcm16) {
    this.uplinks.get(source)?.send(pcm16);
  }
  /**
   * Stop Client work on plugin unload without stopping the Host meeting.
   * @returns after the follow stream closed.
   */
  async dispose() {
    this.mounted = 0;
    this.lifetime.abort();
    this.closeUplinks();
    this.detach();
    await Promise.all(this.detaching);
  }
  connect() {
    this.detach();
    const stream = this.gateway.$stream({
      name: "Meeting follow",
      open: (signal) => this.remote.follow(this.sessionId, signal),
      ended: () => new MeetingViewError("followEnded"),
      carrierFailed: () => {
        if (this.stream === stream) this.patch({ connected: false });
      }
    });
    this.stream = stream;
    void this.consume(stream);
  }
  detach() {
    const previous = this.stream;
    this.stream = void 0;
    this.patch({ connected: false });
    if (previous === void 0) return;
    const cleanup = previous.dispose().finally(() => {
      this.detaching.delete(cleanup);
    });
    this.detaching.add(cleanup);
  }
  async consume(stream) {
    let cursor = { generation: 0, sequence: 0 };
    try {
      for await (const item of stream) {
        if (this.stream !== stream) return;
        const frame = item.value;
        if (cursor.generation !== item.generation) {
          if (frame.type !== "snapshot") throw new MeetingViewError("invalidFrame", "Meeting stream generation is missing its snapshot");
          item.accept();
          this.adopt(frame.info, frame.partials);
        } else if (frame.type === "snapshot") {
          throw new MeetingViewError("invalidFrame", "Unexpected meeting snapshot");
        } else if (frame.sequence <= cursor.sequence) {
          throw new MeetingViewError("invalidFrame", "Meeting frame sequence went backwards");
        } else if (frame.type === "partial") {
          const partials = this.state.getSnapshot().partials.filter((partial2) => partial2.source !== frame.partial.source);
          this.patch({ partials: frame.partial.text === "" ? partials : [...partials, frame.partial] });
        } else {
          this.adopt(frame.info, frame.info.phase === "stopped" ? [] : this.state.getSnapshot().partials);
        }
        cursor = { generation: item.generation, sequence: frame.sequence };
        this.patch({ connected: true });
      }
    } catch (error51) {
      if (this.stream === stream) this.fail(error51);
    }
  }
  /** A terminal Host frame settles stop immediately; delayed non-terminal frames cannot reopen it. */
  adopt(info, partials) {
    const current = this.state.getSnapshot();
    if (info === null) {
      this.patch({ partials, ...current.phase === "starting" ? {} : { info: void 0, phase: current.info === void 0 ? "idle" : current.phase } });
      return;
    }
    if (current.phase === "starting" && current.info?.id === info.id) return;
    if (current.info?.id === info.id && current.info.phase === "stopped" && info.phase !== "stopped") return;
    const phase = info.phase === "stopped" ? "stopped" : current.phase === "starting" || current.phase === "stopping" ? current.phase : info.phase;
    this.patch({ info, partials, phase });
    if (info.phase === "stopped") {
      this.closeUplinks();
      if (info.error !== void 0) this.patch({ phase: "failed", error: info.error });
    }
  }
  openUplink(source) {
    const info = this.state.getSnapshot().info;
    if (info === void 0 || this.lifetime.signal.aborted) return;
    this.uplinks.get(source)?.close();
    const socket = new AudioUplinkSocket(audioUplinkUrl(this.options.origin, { sessionId: this.sessionId, meetingId: info.id, source }), {
      sessionId: this.sessionId,
      meetingId: info.id,
      source,
      maxBufferedBytes: this.options.maxUplinkBufferedBytes,
      onPhase: (phase, reason) => {
        if (this.uplinks.get(source) !== socket) return;
        this.patch({ uplinks: { ...this.state.getSnapshot().uplinks, [source]: phase } });
        if (phase === "closed" && reason !== "capture stopped" && this.state.getSnapshot().phase === "recording") {
          this.retries.set(source, setTimeout(() => {
            this.retries.delete(source);
            this.openUplink(source);
          }, this.options.uplinkRetryMs));
        }
      }
    }, this.options.connect);
    this.uplinks.set(source, socket);
    this.patch({ uplinks: { ...this.state.getSnapshot().uplinks, [source]: "connecting" } });
  }
  closeUplinks() {
    for (const timer of this.retries.values()) clearTimeout(timer);
    this.retries.clear();
    for (const socket of this.uplinks.values()) socket.close();
    this.uplinks.clear();
    this.patch({ uplinks: {} });
  }
  patch(patch) {
    this.state.set({ ...this.state.getSnapshot(), ...patch });
  }
  fail(error51) {
    const failure = remoteErrorOf(error51);
    const issue2 = failure?.code === "meeting/active" ? "alreadyActive" : failure?.code === "meeting/provider-failed" ? "providerFailed" : failure?.code === "meeting/unavailable" ? "unavailable" : failure?.code === "meeting/view" ? failure.details.issue : void 0;
    this.closeUplinks();
    this.patch({
      phase: "failed",
      error: error51 instanceof Error ? error51.message : String(error51),
      ...issue2 === void 0 ? {} : { issue: issue2 }
    });
  }
};
function valueOf(result) {
  if (!result.ok) throw result.error;
  return result.value;
}

// packages/meeting-controller/src/client/assistant.ts
var import_dsh_client_store2 = require("@deepseek-ai/dsh-client-store");
var AssistantView = class {
  constructor(id, remote, gateway) {
    this.id = id;
    this.remote = remote;
    this.gateway = gateway;
  }
  id;
  remote;
  gateway;
  /** Shared Host snapshot; UI consumers cannot independently mutate Note state. */
  state = (0, import_dsh_client_store2.createSnapshotStore)({ note: { text: "", version: 0, coveredSeq: -1, pinned: false }, mode: "observe", answers: [], error: null });
  streams = /* @__PURE__ */ new Set();
  closing = /* @__PURE__ */ new Set();
  viewers = 0;
  activeViewers = 0;
  activeStream = false;
  /**
   * Share one canonical stream across mounted viewers.
   * @param active - permits inference only for the Assist view.
   * @returns the idempotent viewer detach callback.
   */
  mount(active) {
    this.viewers++;
    if (active) this.activeViewers++;
    this.reconcile();
    let detached = false;
    return () => {
      if (detached) return;
      detached = true;
      this.viewers--;
      if (active) this.activeViewers--;
      this.reconcile();
    };
  }
  reconcile() {
    const active = this.activeViewers > 0;
    if (this.viewers > 0 && this.streams.size > 0 && this.activeStream === active) return;
    for (const stream2 of this.streams) {
      this.streams.delete(stream2);
      const done = stream2.dispose().finally(() => this.closing.delete(done));
      this.closing.add(done);
    }
    if (this.viewers === 0) return;
    this.activeStream = active;
    const stream = this.gateway.$stream({ name: "Meeting assistant", open: (signal) => this.remote.followAssistant(this.id, active, signal), ended: () => new Error("Assistant stream ended"), carrierFailed: () => {
    } });
    this.streams.add(stream);
    void (async () => {
      try {
        for await (const item of stream) {
          if (!this.streams.has(stream)) return;
          item.accept();
          this.state.set(item.value);
        }
      } catch (error51) {
        if (this.streams.has(stream)) this.fail(error51);
      }
    })();
  }
  /**
   * Request a mode change and report transport failures in state.
   * @param mode - shared server-side mode, not a local preference.
   */
  async setMode(mode) {
    try {
      const result = await this.remote.assistantMode(this.id, mode);
      if (!result.ok) this.fail(result.error.message);
    } catch (error51) {
      this.fail(error51);
    }
  }
  /**
   * Change only the auxiliary model and surface any Host refusal.
   * @param selection - model and effort, or null to use the assistance default.
   */
  async selectModel(selection) {
    try {
      const result = await this.remote.selectAssistantModel(this.id, selection);
      if (!result.ok) this.fail(result.error.message);
    } catch (error51) {
      this.fail(error51);
    }
  }
  /**
   * Save background or reject with the Host's refusal.
   * @param text - user-edited background.
   */
  async save(text) {
    const result = await this.remote.saveAssistantNote(this.id, text);
    if (!result.ok) throw new Error(result.error.message);
  }
  /** Request a background refresh from the Session's chat and meeting records. */
  async refresh() {
    try {
      const result = await this.remote.refreshAssistantNote(this.id);
      if (!result.ok) this.fail(result.error.message);
    } catch (error51) {
      this.fail(error51);
    }
  }
  /** Inject a question into the real tracker and reply flow, without ASR or recording. */
  async testQuestion(text) {
    const remote = this.remote;
    const result = await remote.testAssistantQuestion(this.id, text);
    if (!result.ok) throw new Error(result.error?.message ?? "Text test failed");
  }
  /** Close every viewer and wait for pending detachments. */
  async dispose() {
    const streams = [...this.streams];
    this.streams.clear();
    await Promise.all([...streams.map((stream) => stream.dispose()), ...this.closing]);
  }
  fail(error51) {
    this.state.set({ ...this.state.getSnapshot(), error: error51 instanceof Error ? error51.message : String(error51) });
  }
};

// packages/meeting-controller/src/client/index.ts
var MAX_UPLINK_BUFFERED_BYTES = 32e3;
var UPLINK_RETRY_MS = 1e3;
var ClientMeetings = class extends import_cordis2.Service {
  /**
   * @param ctx - Client root Context with Gateway and meeting Remote namespace.
   * @param remote - generated meeting namespace.
   */
  constructor(ctx, remote) {
    super(ctx, "meetings");
    this.remote = remote;
    ctx.effect(() => async () => {
      const disposing = [...this.views.values()].map((view) => view.dispose());
      disposing.push(...[...this.assistants.values()].map((view) => view.dispose()));
      this.assistants.clear();
      this.views.clear();
      await Promise.all(disposing);
    }, "meeting-controller.client.views");
  }
  remote;
  views = /* @__PURE__ */ new Map();
  assistants = /* @__PURE__ */ new Map();
  /**
   * Return the stable view for one Session.
   * @param sessionId - Session whose meetings the view follows.
   * @returns its observable state and meeting commands.
   */
  view(sessionId) {
    let view = this.views.get(sessionId);
    if (view === void 0) {
      const location = globalThis.location;
      view = new MeetingView(sessionId, this.remote, this.ctx.remote, {
        origin: location?.origin !== void 0 && location.origin !== "null" ? location.origin : "http://localhost",
        maxUplinkBufferedBytes: MAX_UPLINK_BUFFERED_BYTES,
        uplinkRetryMs: UPLINK_RETRY_MS
      });
      this.views.set(sessionId, view);
    }
    return view;
  }
  /**
   * Create the working directory a new meeting Session should run in, before that Session exists.
   * @returns the absolute directory under the Host's meetings root.
   * @throws when the Host cannot create it.
   */
  async createMeetingDirectory() {
    const result = await this.remote.createMeetingDirectory();
    if (!result.ok) throw result.error;
    return result.value;
  }
  /**
   * Delete a finished meeting.
   * @param sessionId - the meeting Session.
   * @returns after its files moved to the trash.
   * @throws when the Host refuses, for example while the meeting records.
   */
  async deleteMeeting(sessionId) {
    const result = await this.remote.deleteMeeting(sessionId);
    if (!result.ok) throw result.error;
  }
  /**
   * @returns the Session ids of every deleted meeting.
   * @throws when the Host cannot read the trash.
   */
  async deletedMeetings() {
    const result = await this.remote.deletedMeetings();
    if (!result.ok) throw result.error;
    return result.value;
  }
  /** @returns the shared vocabulary, newest change first. */
  async listVocabulary() {
    const result = await this.vocabularyRemote().listVocabulary();
    if (!result.ok) throw result.error;
    return result.value;
  }
  /** @param request - spelling, misrecognitions and status. */
  async saveVocabularyTerm(request) {
    const result = await this.vocabularyRemote().saveVocabularyTerm(request);
    if (!result.ok) throw result.error;
  }
  /** @param term - spelling of the stored term to remove. */
  async deleteVocabularyTerm(term) {
    const result = await this.vocabularyRemote().deleteVocabularyTerm(term);
    if (!result.ok) throw result.error;
  }
  vocabularyRemote() {
    return this.remote;
  }
  /**
   * Resolve one shared assistant model for all Session viewers.
   * @param sessionId - owner of the shared background.
   * @returns its private assistant model.
   */
  assistant(sessionId) {
    let view = this.assistants.get(sessionId);
    if (!view) {
      view = new AssistantView(sessionId, this.remote, this.ctx.remote);
      this.assistants.set(sessionId, view);
    }
    return view;
  }
};
function apply(ctx) {
  new ClientMeetings(ctx, ctx.remote.meeting);
}

// packages/ui-meeting/src/client/locales.ts
var zh = {
  assistTextTest: "\u6587\u5B57\u63D0\u95EE\u6D4B\u8BD5\uFF08\u65E0\u9700\u5F55\u97F3\uFF09",
  assistTestQuestion: "\u6587\u5B57\u6D4B\u8BD5\u95EE\u9898",
  assistTestSend: "\u53D1\u9001\u6D4B\u8BD5\u95EE\u9898",
  assistReplyStyle: "\u56DE\u7B54\u957F\u5EA6\uFF1A\u6700\u591A {sentences} \u53E5 \xB7 \u82F1\u6587\u6700\u591A {words} \u8BCD \xB7 \u53EF\u5728\u5BF9\u8BDD\u4E2D\u4FEE\u6539",
  assistContext: "\u80CC\u666F\uFF1A\u5F53\u524D\u5BF9\u8BDD + {count} \u4EFD\u7F13\u5B58\u8D44\u6599",
  vocabularyHeading: "\u5168\u5C40\u4F1A\u8BAE\u8BCD\u5178",
  vocabularyRefresh: "\u5237\u65B0",
  vocabularyLoading: "\u6B63\u5728\u8BFB\u53D6\u8BCD\u5178\u2026",
  roomMic: "\u9EA6\u514B\u98CE\uFF08\u73B0\u573A\u58F0\u97F3\uFF09",
  audioSourceHelp: "\u4E86\u89E3 {source}",
  microphoneHelp: "\u6536\u5B9E\u9645\u9EA6\u514B\u98CE\u542C\u5230\u7684\u58F0\u97F3\uFF0C\u5305\u62EC\u4F60\u8BF4\u7684\u8BDD\u548C\u540C\u4E00\u623F\u95F4\u91CC\u7684\u4EBA\u3002\u6234\u8033\u673A\u5F00\u7EBF\u4E0A\u4F1A\uFF0C\u60F3\u8BB0\u5F55\u81EA\u5DF1\u7684\u53D1\u8A00\uFF0C\u5C31\u6253\u5F00\u8FD9\u4E00\u9879\u3002",
  systemAudioHelp: "\u76F4\u63A5\u6536\u7535\u8111\u64AD\u653E\u7684\u58F0\u97F3\uFF0C\u4F8B\u5982 Zoom \u6216 Google Meet \u7684\u901A\u8BDD\uFF0C\u5373\u4F7F\u58F0\u97F3\u53EA\u5728\u8033\u673A\u91CC\u64AD\u653E\u4E5F\u53EF\u4EE5\u3002\u60F3\u540C\u65F6\u8BB0\u5F55\u81EA\u5DF1\u548C\u7EBF\u4E0A\u53D1\u8A00\uFF0C\u5C31\u628A\u9EA6\u514B\u98CE\u4E5F\u6253\u5F00\u3002",
  allAsOther: "\u9ED8\u8BA4\u6309\u5BF9\u65B9\u53D1\u8A00\u5904\u7406 \xB7 \u53EF\u89E6\u53D1\u5373\u65F6\u5E94\u7B54\u3002",
  voiceMatchMode: "\u58F0\u7EB9\u6BD4\u5BF9\u6210\u529F\u624D\u6807\u4E3A\u300C\u6211\u300D\uFF0C\u5176\u4ED6\u53D1\u8A00\u6309\u5BF9\u65B9\u5904\u7406\u3002",
  voiceChecking: "\u6B63\u5728\u68C0\u67E5\u58F0\u7EB9\u2026",
  voiceStored: "\u6211\u7684\u58F0\u7EB9\u5DF2\u5F55\u5236",
  voiceStoredInactive: "\u6211\u7684\u58F0\u7EB9\u5DF2\u4FDD\u5B58 \xB7 \u6821\u9A8C\u5F15\u64CE\u672A\u63A5\u5165\uFF0C\u5F53\u524D\u5168\u90E8\u6309\u5BF9\u65B9\u5904\u7406",
  noteUpdating: "\u6B63\u5728\u6574\u7406\u80CC\u666F\u2026",
  noteUnprepared: "\u8865\u5145\u7B14\u8BB0\u672A\u4FDD\u5B58 \xB7 \u5BF9\u8BDD\u8D44\u6599\u4ECD\u53EF\u7528\u4E8E\u534F\u52A9",
  noteTitle: "\u80CC\u666F Note",
  noteClose: "\u6536\u8D77",
  noteResizeLeft: "\u62D6\u52A8\u5DE6\u4E0B\u89D2\u8C03\u6574 Note \u5927\u5C0F",
  noteResizeRight: "\u62D6\u52A8\u53F3\u4E0B\u89D2\u8C03\u6574 Note \u5927\u5C0F",
  noteLocked: "\u5373\u65F6\u5E94\u7B54 \xB7 \u53EF\u624B\u52A8\u4FDD\u5B58\u6216\u91CD\u65B0\u751F\u6210",
  noteSaved: "\u5DF2\u4FDD\u5B58 \xB7 \u7248\u672C {version}",
  notePinned: "\u5DF2\u4FDD\u5B58\u5E76\u9501\u5B9A \xB7 \u7248\u672C {version} \xB7 \u81EA\u52A8\u66F4\u65B0\u5DF2\u6682\u505C",
  noteEmpty: "\u534F\u52A9\u4F1A\u81EA\u52A8\u4F7F\u7528\u5F53\u524D\u5BF9\u8BDD\u548C\u5DF2\u8BFB\u9879\u76EE\u8D44\u6599\uFF1B\u8FD9\u91CC\u53EF\u8865\u5145\u6216\u6574\u7406\u80CC\u666F\u3002",
  noteRefresh: "\u91CD\u65B0\u751F\u6210",
  assistRunning: "\u8F85\u52A9\u5DF2\u542F\u7528 \xB7 \u4F7F\u7528\u5F53\u524D\u5BF9\u8BDD\u4E0E\u9879\u76EE\u8D44\u6599",
  assistView: "\u8F85\u52A9",
  assistMode: "\u8F85\u52A9\u6A21\u5F0F",
  assistObserve: "\u89C2\u5BDF\u8F85\u52A9",
  assistInstant: "\u5373\u65F6\u5E94\u7B54",
  assistUnavailable: "\u8F85\u52A9\u51C6\u5907\u5C31\u7EEA \xB7 \u5C1A\u672A\u63A5\u5165\u56DE\u7B54\u6A21\u578B",
  assistEmpty: "\u5F00\u59CB\u4F1A\u8BAE\u540E\u663E\u793A\u53D1\u8A00\uFF1B\u89C2\u5BDF\u8F85\u52A9\u6574\u7406\u80CC\u666F\uFF0C\u5373\u65F6\u5E94\u7B54\u751F\u6210\u53EF\u76F4\u63A5\u8BF4\u51FA\u7684\u56DE\u590D\u3002",
  assistModel: "\u6A21\u578B",
  assistReasoning: "\u63A8\u7406",
  assistModelDefault: "\u9ED8\u8BA4 \xB7 {model}",
  assistModelChat: "\u8DDF\u968F\u5BF9\u8BDD\u6A21\u578B",
  assistModelLoading: "\u6B63\u5728\u52A0\u8F7D\u6A21\u578B\u2026",
  assistProviderDefault: "\u6A21\u578B\u9ED8\u8BA4",
  assistAI: "AI \u4EE3\u6211\u56DE\u7B54",
  assistUnknown: "\u672A\u77E5\u53D1\u8A00\u4EBA",
  speakerNumber: "\u8BF4\u8BDD\u4EBA {number}",
  assistStatus_pending: "\u7B49\u5F85\u4E2D",
  assistStatus_complete: "\u5DF2\u5B8C\u6210",
  assistStatus_failed: "\u5931\u8D25",
  assistStatus_cancelled: "\u5DF2\u53D6\u6D88",
  assistStatus_stale: "\u5DF2\u8FC7\u65F6",
  assistCodeCopy: "\u590D\u5236",
  assistCodeCopied: "\u5DF2\u590D\u5236",
  assistFootnotes: "\u811A\u6CE8",
  title: "\u4F1A\u8BAE\u6A21\u5F0F",
  description: "\u5B9E\u65F6\u8F6C\u5F55\u4F1A\u8BAE\u5E76\u533A\u5206\u53D1\u8A00\u4EBA",
  view: "\u4F1A\u8BAE",
  meetingTitle: "\u4F1A\u8BAE {m}\u6708{d}\u65E5 {HH}:{mm}",
  provider: "\u8BC6\u522B\u670D\u52A1",
  refineProvider: "\u6821\u51C6\u670D\u52A1",
  language: "\u8BED\u8A00",
  sources: "\u97F3\u9891\u6765\u6E90",
  mic: "\u6211\u7684\u9EA6\u514B\u98CE",
  micDevice: "\u9EA6\u514B\u98CE\u8BBE\u5907",
  micDefault: "\u7CFB\u7EDF\u9ED8\u8BA4",
  others: "\u7CFB\u7EDF\u97F3\u9891",
  othersSystem: "\u7535\u8111\u64AD\u653E\u7684\u58F0\u97F3\uFF08\u684C\u9762\uFF09",
  othersDisplay: "\u5171\u4EAB\u97F3\u9891\uFF08\u6D4F\u89C8\u5668\uFF09",
  othersDevice: "\u8F93\u5165\u8BBE\u5907\uFF08\u865A\u62DF\u58F0\u5361\uFF09",
  start: "\u5F00\u59CB\u4F1A\u8BAE",
  starting: "\u6B63\u5728\u8FDE\u63A5\u8BC6\u522B\u670D\u52A1\u2026",
  stop: "\u7ED3\u675F\u4F1A\u8BAE",
  stopping: "\u6B63\u5728\u7ED3\u675F\u2026",
  recording: "\u5F55\u5236\u4E2D",
  stopped: "\u4F1A\u8BAE\u5DF2\u7ED3\u675F",
  idle: "\u5C1A\u672A\u5F00\u59CB",
  disconnected: "\u4E0E\u4E3B\u673A\u7684\u8FDE\u63A5\u5DF2\u65AD\u5F00\u3002",
  reconnect: "\u91CD\u65B0\u8FDE\u63A5",
  refineRunning: "\u5B8C\u6574\u6821\u51C6\u4E2D\uFF1A{provider}",
  refineDone: "\u5DF2\u5B8C\u6574\u6821\u51C6\uFF1A{provider}",
  refineFailed: "\u5B8C\u6574\u6821\u51C6\u5931\u8D25\uFF1A{message}",
  refineUpTo: "\u5DF2\u6821\u51C6\u81F3 {time}\uFF1A{provider}",
  refineButton: "\u5B8C\u6574\u6821\u51C6\u5F55\u97F3",
  correctedUpTo: "DeepSeek \u5DF2\u6821\u6B63\u81F3 {time}",
  correctFailed: "DeepSeek \u6821\u6B63\u5931\u8D25\uFF1A{message}",
  vocabulary: "\u5DF2\u786E\u8BA4 {count} \u4E2A\u8BCD\u6761",
  vocabularyHint: "\u6240\u6709\u4F1A\u8BAE\u5171\u4EAB\u8FD9\u4EFD\u8BCD\u5178\u3002\u516C\u53F8\u540D\u79F0\u3001\u7F29\u5199\u548C\u4E13\u4E1A\u672F\u8BED\u53EF\u624B\u52A8\u6DFB\u52A0\uFF0C\u4E5F\u4F1A\u4ECE\u4F1A\u8BAE\u6821\u6B63\u4E2D\u9010\u6B65\u79EF\u7D2F\u3002\u5DF2\u786E\u8BA4\u8BCD\u6761\u53EF\u7528\u4E8E\u8BED\u97F3\u8BC6\u522B\u548C\u6574\u6BB5\u5F55\u97F3\u6821\u51C6\uFF0C\u5019\u9009\u8BCD\u4F9B\u6587\u5B57\u6821\u6B63\u53C2\u8003\u3002",
  vocabularyTerm: "\u6B63\u786E\u5199\u6CD5",
  vocabularyHeardAs: "\u5E38\u88AB\u542C\u6210\uFF08\u9017\u53F7\u5206\u9694\uFF0C\u53EF\u7559\u7A7A\uFF09",
  vocabularyAdd: "\u6DFB\u52A0",
  vocabularyEmpty: "\u8FD8\u6CA1\u6709\u8BCD\u3002",
  vocabularyConfirmed: "\u5DF2\u786E\u8BA4",
  vocabularyCandidate: "\u5019\u9009",
  vocabularyWas: "\u66FE\u88AB\u542C\u6210\uFF1A{list}",
  vocabularyConfirm: "\u786E\u8BA4",
  vocabularyDelete: "\u5220\u9664",
  vocabularyFailed: "\u8BCD\u5178\u64CD\u4F5C\u5931\u8D25\uFF1A{message}",
  refineHint: "\u7528\u6574\u6BB5\u5F55\u97F3\u91CD\u65B0\u8F6C\u5199\uFF0C\u66FF\u6362\u5B9E\u65F6\u8BB0\u5F55\u3002",
  segments: "{count} \u6BB5\u5DF2\u8BB0\u5F55",
  partial: "\u8BC6\u522B\u4E2D\u2026",
  noTranscript: "\u8FD8\u6CA1\u6709\u4F1A\u8BAE\u8BB0\u5F55\u3002\u9009\u62E9\u53F3\u4FA7\u7684\u97F3\u9891\u6765\u6E90\u548C\u8BC6\u522B\u670D\u52A1\uFF0C\u7136\u540E\u5F00\u59CB\u4F1A\u8BAE\u3002",
  me: "\u6211",
  keys: "API \u5BC6\u94A5",
  keyConfigured: "\u5DF2\u914D\u7F6E",
  keyMissing: "\u672A\u914D\u7F6E",
  keySave: "\u4FDD\u5B58",
  keyPlaceholder: "\u7C98\u8D34 {ref}",
  keySaved: "\u5BC6\u94A5\u5DF2\u4FDD\u5B58\u3002",
  keyFailed: "\u4FDD\u5B58\u5BC6\u94A5\u5931\u8D25\uFF1A{message}",
  speechLoading: "\u6B63\u5728\u8BFB\u53D6\u670D\u52A1\u914D\u7F6E\u2026",
  speechLookupFailed: "\u65E0\u6CD5\u8BFB\u53D6\u8BED\u97F3\u670D\u52A1\u914D\u7F6E\u3002",
  speechUnavailable: "\u5F53\u524D\u6CA1\u6709\u53EF\u914D\u7F6E\u7684\u8BED\u97F3\u670D\u52A1\u3002",
  speechSetupTitle: "\u914D\u7F6E\u8BED\u97F3\u670D\u52A1",
  speechSetupClose: "\u5173\u95ED\u8BBE\u7F6E",
  speechSetupPickerHint: "\u9009\u62E9\u4E00\u5BB6\u670D\u52A1\uFF0C\u6309\u63D0\u793A\u83B7\u53D6\u5E76\u6DFB\u52A0 API Key\u3002",
  speechVendor: "\u5382\u5546",
  speechVendorConsole: "\u6253\u5F00 {provider} \u63A7\u5236\u53F0",
  speechVendorSteps: "\u5728\u5B98\u7F51\u767B\u5F55\u6216\u6CE8\u518C\uFF0C\u6309\u9700\u5F00\u901A\u8BA1\u8D39\u5E76\u521B\u5EFA API Key\uFF0C\u518D\u56DE\u5230\u8FD9\u91CC\u7C98\u8D34\u3002",
  speechKeyLabel: "API Key",
  speechManageKeys: "\u7BA1\u7406 API Key",
  speechKeyReadOnly: "\u6B64\u5BC6\u94A5\u7531 DSH \u5BBF\u4E3B\u914D\u7F6E\u7BA1\u7406\u3002",
  speechSaving: "\u6B63\u5728\u4FDD\u5B58\u2026",
  speechSave: "\u4FDD\u5B58\u5E76\u542F\u7528",
  speechSaveFailed: "\u65E0\u6CD5\u4FDD\u5B58\u670D\u52A1\u51ED\u636E\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  speechCloudSteps: "\u5728\u5382\u5546\u63A7\u5236\u53F0\u5F00\u901A\u6240\u9700\u7684\u5B9E\u65F6\u8BC6\u522B\u6216\u5F55\u97F3\u8F6C\u5199\u670D\u52A1\uFF0C\u7136\u540E\u586B\u5199\u5BF9\u5E94\u51ED\u636E\u3002",
  speechActivate: "\u5F00\u901A\u8BED\u97F3\u670D\u52A1",
  speechAccountAppId: "\u67E5\u770B\u8D26\u53F7 AppID",
  speechFieldsInvalid: "\u8BF7\u68C0\u67E5\u51ED\u636E\u683C\u5F0F\uFF0C\u5E76\u586B\u5199\u5168\u90E8\u5B57\u6BB5\u3002",
  uplink: "\u97F3\u9891\u901A\u9053",
  uplinkConnecting: "\u8FDE\u63A5\u4E2D",
  uplinkOpen: "\u5DF2\u8FDE\u63A5",
  uplinkClosed: "\u5DF2\u65AD\u5F00",
  captureFailed: "\u65E0\u6CD5\u91C7\u96C6\u300C{source}\u300D\uFF1A{message}",
  capturePreparing: "\u6B63\u5728\u6253\u5F00\u97F3\u6E90\u2026",
  capturePermission: "\u6D4F\u89C8\u5668\u62D2\u7EDD\u4E86\u8BBF\u95EE\u6743\u9650\uFF0C\u8BF7\u5728\u5730\u5740\u680F\u5141\u8BB8\u9EA6\u514B\u98CE\u6216\u5171\u4EAB\u3002",
  captureNoAudio: "\u5171\u4EAB\u65F6\u6CA1\u6709\u52FE\u9009\u300C\u5171\u4EAB\u97F3\u9891\u300D\uFF0C\u8BF7\u91CD\u65B0\u5171\u4EAB\u5E76\u52FE\u9009\u3002",
  captureUnavailable: "\u6B64\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u97F3\u9891\u91C7\u96C6\u3002",
  captureDesktopUnavailable: "\u684C\u9762\u97F3\u9891\u7EC4\u4EF6\u5C1A\u672A\u8FDE\u63A5\u3002\u8BF7\u91CD\u65B0\u6253\u5F00 DeepSeek Harness \u540E\u91CD\u8BD5\u3002",
  captureSystemAudioPermission: "\u8BF7\u5728\u300C\u7CFB\u7EDF\u8BBE\u7F6E \u2192 \u9690\u79C1\u4E0E\u5B89\u5168 \u2192 \u5F55\u5C4F\u4E0E\u7CFB\u7EDF\u5F55\u97F3 \u2192 \u4EC5\u7CFB\u7EDF\u5F55\u97F3\u300D\u4E2D\u5141\u8BB8 DeepSeek Harness\uFF0C\u518D\u9000\u51FA\u5E76\u91CD\u65B0\u6253\u5F00\u5E94\u7528\u3002",
  captureScreenPermission: "\u8BF7\u5728\u300C\u7CFB\u7EDF\u8BBE\u7F6E \u2192 \u9690\u79C1\u4E0E\u5B89\u5168 \u2192 \u5F55\u5C4F\u4E0E\u7CFB\u7EDF\u5F55\u97F3\u300D\u4E2D\u5141\u8BB8 DeepSeek Harness\uFF0C\u518D\u9000\u51FA\u5E76\u91CD\u65B0\u6253\u5F00\u5E94\u7528\u3002",
  captureMicrophonePermission: "\u8BF7\u5728\u300C\u7CFB\u7EDF\u8BBE\u7F6E \u2192 \u9690\u79C1\u4E0E\u5B89\u5168 \u2192 \u9EA6\u514B\u98CE\u300D\u4E2D\u5141\u8BB8 DeepSeek Harness\u3002",
  captureEnded: "\u300C{source}\u300D\u7684\u91C7\u96C6\u5DF2\u505C\u6B62\u3002",
  alreadyActive: "\u8FD9\u4E2A\u4F1A\u8BDD\u5DF2\u7ECF\u5728\u5F55\u5236\u4F1A\u8BAE\u3002",
  providerFailed: "\u8BC6\u522B\u670D\u52A1\u65E0\u6CD5\u8FDE\u63A5\uFF1A{message}",
  unavailable: "\u4F1A\u8BAE\u4E0D\u5B58\u5728\u6216\u5DF2\u7ED3\u675F\u3002",
  followEnded: "\u4F1A\u8BAE\u72B6\u6001\u6D41\u5DF2\u7ED3\u675F\uFF0C\u8BF7\u91CD\u65B0\u8FDE\u63A5\u3002",
  invalidFrame: "\u4F1A\u8BAE\u72B6\u6001\u4F20\u8F93\u5F02\u5E38\uFF0C\u8BF7\u91CD\u65B0\u8FDE\u63A5\u3002",
  hint: "\u9EA6\u514B\u98CE\u6536\u73B0\u573A\u58F0\u97F3\uFF0C\u7CFB\u7EDF\u97F3\u9891\u6536\u8BBE\u5907\u64AD\u653E\u7684\u58F0\u97F3\u3002\u53EF\u4EE5\u540C\u65F6\u5F00\u542F\u3002\u4EC5\u91C7\u96C6\u97F3\u9891\uFF0C\u6240\u9009\u97F3\u6E90\u4F1A\u53D1\u9001\u7ED9\u8BED\u97F3\u8BC6\u522B\u670D\u52A1\u3002\u7CFB\u7EDF\u97F3\u9891\u53EF\u80FD\u5305\u542B\u5176\u4ED6\u5E94\u7528\u7684\u58F0\u97F3\u3002",
  durationLabel: "\u5F00\u59CB\u4E8E {time}",
  level: "\u97F3\u91CF",
  language_en: "\u82F1\u8BED",
  language_zh: "\u4E2D\u6587",
  language_auto: "\u81EA\u52A8",
  languageAdd: "\u6DFB\u52A0\u8BED\u8A00",
  languageSearch: "\u641C\u7D22\u8BED\u8A00\u6216\u4EE3\u7801",
  languageNoMatch: "\u5F53\u524D\u8BC6\u522B\u670D\u52A1\u6CA1\u6709\u5339\u914D\u7684\u53EF\u6DFB\u52A0\u8BED\u8A00\u3002",
  languageNoMore: "\u5F53\u524D\u8BC6\u522B\u670D\u52A1\u6CA1\u6709\u5176\u4ED6\u53EF\u6DFB\u52A0\u7684\u8BED\u8A00\u3002",
  languageNoOptions: "\u5F53\u524D\u8BC6\u522B\u6A21\u578B\u672A\u58F0\u660E\u53EF\u7528\u8BED\u79CD\uFF0C\u8BF7\u66F4\u6362\u8BC6\u522B\u670D\u52A1\u3002",
  languagePickProvider: "\u9009\u62E9\u8BC6\u522B\u670D\u52A1\u540E\uFF0C\u53EF\u4F7F\u7528\u8BE5\u670D\u52A1\u652F\u6301\u7684\u8BED\u8A00\u3002",
  languageAutoHint: "\u7531\u5F53\u524D\u8BC6\u522B\u670D\u52A1\u5224\u65AD\u8BED\u79CD\uFF0C\u8303\u56F4\u53D6\u51B3\u4E8E\u6240\u9009\u6A21\u578B\u3002",
  languageUnsupported: "\u5F53\u524D\u8BC6\u522B\u670D\u52A1\u65E0\u6CD5\u624B\u52A8\u6307\u5B9A\u6B64\u8BED\u79CD\u3002",
  languageRefineUnavailable: "\u5F53\u524D\u6821\u51C6\u670D\u52A1\u4E0D\u652F\u6301\u6240\u9009\u8BED\u79CD\u3002\u53EF\u7EE7\u7EED\u8F6C\u5199\uFF0C\u6216\u66F4\u6362\u6821\u51C6\u670D\u52A1\u3002",
  headphones: "\u6211\u6234\u7740\u8033\u673A",
  headphonesHint: "\u4E0D\u6234\u8033\u673A\u65F6\uFF0C\u9EA6\u514B\u98CE\u58F0\u97F3\u4F1A\u7528\u4F60\u5F55\u5236\u7684\u58F0\u7EB9\u9010\u6BB5\u6821\u9A8C\uFF0C\u907F\u514D\u628A\u522B\u4EBA\u7684\u8BDD\u8BB0\u6210\u4F60\u8BF4\u7684\u3002",
  enrollTitle: "\u58F0\u7EB9\u6821\u9A8C",
  enrollButton: "\u5F55\u5236\u6211\u7684\u58F0\u97F3",
  enrollAgain: "\u91CD\u65B0\u5F55\u5236",
  enrollRecording: "\u5F55\u5236\u4E2D\u2026 {seconds}/{total} \u79D2",
  enrollSaving: "\u6B63\u5728\u4FDD\u5B58\u2026",
  enrollDone: "\u8FD9\u4EFD\u58F0\u7EB9\u5DF2\u4FDD\u5B58\u3002",
  enrollFailed: "\u5F55\u5236\u5931\u8D25\uFF1A{message}",
  enrolled: "\u5DF2\u5F55\u5236\u58F0\u7EB9",
  notEnrolled: "\u5C1A\u672A\u5F55\u5236\u58F0\u7EB9",
  myVoiceprint: "\u6211\u7684\u58F0\u7EB9",
  enrollSave: "\u4FDD\u5B58\u58F0\u7EB9",
  enrollCancel: "\u53D6\u6D88\u5F55\u5236",
  enrollReady: "\u5F55\u5236\u5B8C\u6210\uFF0C\u53EF\u4EE5\u4FDD\u5B58\u58F0\u7EB9\u3002",
  enrollReadyReplace: "\u5F55\u5236\u5B8C\u6210\u3002\u4FDD\u5B58\u540E\u4F1A\u66F4\u65B0\u8FD9\u4E2A\u8BED\u79CD\u7684\u6837\u672C\u3002",
  enrollReplaced: "\u8FD9\u4E2A\u8BED\u79CD\u7684\u58F0\u7EB9\u5DF2\u66F4\u65B0\u3002",
  enrollUnavailable: "\u672C\u673A\u58F0\u7EB9\u5F15\u64CE\u4E0D\u53EF\u7528\u3002",
  enrollAfterMeeting: "\u8BF7\u5728\u4F1A\u8BAE\u7ED3\u675F\u540E\u5F55\u5236\u6216\u4FDD\u5B58\u58F0\u7EB9\u3002",
  voiceSampleIntro: "\u5206\u522B\u5F55\u4E00\u6BB5\uFF0C\u5E2E\u52A9\u4F1A\u8BAE\u8FA8\u8BA4\u4F60\u7684\u53D1\u8A00\u3002",
  voiceSampleGroup: "\u58F0\u7EB9\u6837\u672C\u8BED\u8A00",
  voiceSampleZh: "\u4E2D\u6587",
  voiceSampleEn: "\u82F1\u8BED",
  voiceSampleCount: "\u5DF2\u5F55 {count}/2",
  voiceSampleReady: "\u5DF2\u5F55\u5236",
  voiceSampleMissing: "\u5F85\u5F55\u5236",
  voiceLegacySample: "\u73B0\u6709\u58F0\u7EB9\u53EF\u7528\u3002\u8865\u5F55\u540E\u53EF\u6309\u8BED\u79CD\u6BD4\u5BF9\u3002",
  voiceRecordingProgress: "\u58F0\u7EB9\u5F55\u5236\u8FDB\u5EA6",
  enrollPrompt: "\u7528\u5E73\u65F6\u7684\u8BED\u901F\u6717\u8BFB\u3002\u5F55\u5236 {seconds} \u79D2\u3002",
  playerPlay: "\u64AD\u653E",
  playerPause: "\u6682\u505C",
  playerPrevious: "\u4E0A\u4E00\u53E5",
  playerNext: "\u4E0B\u4E00\u53E5",
  playerSeek: "\u64AD\u653E\u4F4D\u7F6E",
  playerSpeed: "\u64AD\u653E\u901F\u5EA6",
  playerSentence: "\u9010\u53E5",
  playerSentenceHint: "\u64AD\u5B8C\u4E00\u53E5\u540E\u6682\u505C\uFF0C\u518D\u6309\u64AD\u653E\u542C\u4E0B\u4E00\u53E5",
  playerFailed: "\u5F55\u97F3\u65E0\u6CD5\u64AD\u653E\uFF1A{message}",
  playerPlayFrom: "\u4ECE {time} \u5F00\u59CB\u64AD\u653E",
  playerRecording: "\u9009\u62E9\u5F55\u97F3",
  playerPart: "\u7B2C {n} \u6BB5",
  playerPlayRecording: "\u64AD\u653E\u8FD9\u6BB5\u5F55\u97F3",
  recordings: "\u5F55\u97F3",
  recordingsEmpty: "\u8FD8\u6CA1\u6709\u4FDD\u5B58\u7684\u5F55\u97F3\u3002\u7ED3\u675F\u4F1A\u8BAE\u540E\uFF0C\u5F55\u97F3\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\u3002",
  recordingDownload: "\u4E0B\u8F7D",
  recordingWhen: "{m}\u6708{d}\u65E5 {HH}:{mm}",
  recordingFailed: "\u4E0B\u8F7D\u5931\u8D25\uFF1A{message}",
  downloadRecording: "\u4E0B\u8F7D\u5F55\u97F3",
  downloadTranscript: "\u4E0B\u8F7D\u8F6C\u5199",
  enrollScriptZh: "\u6211\u4EEC\u5148\u770B\u770B\u8FD9\u5468\u7684\u8FDB\u5EA6\uFF0C\u804A\u804A\u9047\u5230\u7684\u95EE\u9898\uFF0C\u518D\u4E00\u8D77\u5B9A\u597D\u4E0B\u5468\u7684\u5B89\u6392\u3002",
  enrollScriptEn: "Let\u2019s start with a quick update on how things went this week. Then we can talk through any open questions and agree on what to do next."
};
var en = {
  assistTextTest: "Test a typed question (no recording)",
  assistTestQuestion: "Text test question",
  assistTestSend: "Send test question",
  assistReplyStyle: "Reply length: up to {sentences} sentences \xB7 {words} English words \xB7 Set preferences in Chat",
  assistContext: "Context: Chat + {count} cached sources",
  vocabularyHeading: "Shared meeting dictionary",
  vocabularyRefresh: "Refresh",
  vocabularyLoading: "Loading dictionary\u2026",
  roomMic: "Microphone (room audio)",
  audioSourceHelp: "About {source}",
  microphoneHelp: "Captures what your microphone hears, including you and others in the room. Enable it to include your voice when you join an online meeting wearing headphones.",
  systemAudioHelp: "Captures computer playback, such as a Zoom or Google Meet call, even through headphones. Enable the microphone as well to include your own voice.",
  allAsOther: "Speech is treated as other participants by default and can trigger Instant replies.",
  voiceMatchMode: "Only a voiceprint match is labelled me; other speech is treated as other participants.",
  voiceChecking: "Checking voice enrollment\u2026",
  voiceStored: "My voiceprint is recorded",
  voiceStoredInactive: "My voiceprint is saved. Verification is unavailable; all speech is treated as other participants.",
  noteUpdating: "Updating background\u2026",
  noteUnprepared: "No supplemental Note \xB7 Chat context remains available",
  noteTitle: "Background Note",
  noteClose: "Close",
  noteResizeLeft: "Resize Note from bottom left",
  noteResizeRight: "Resize Note from bottom right",
  noteLocked: "Instant mode \xB7 Save or regenerate manually",
  noteSaved: "Saved \xB7 Version {version}",
  notePinned: "Saved and locked \xB7 Version {version} \xB7 Automatic updates paused",
  noteEmpty: "Assist automatically uses Chat and prepared project sources. Add or summarize background here.",
  noteRefresh: "Regenerate",
  assistRunning: "Assist enabled \xB7 Uses Chat and prepared project context",
  assistView: "Assist",
  assistMode: "Assist mode",
  assistObserve: "Observe",
  assistInstant: "Instant",
  assistUnavailable: "Assist ready \xB7 Answer model not connected",
  assistEmpty: "Start a meeting to see speech. Observe updates background; Instant drafts replies you can say aloud.",
  assistModel: "Model",
  assistReasoning: "Reasoning",
  assistModelDefault: "Default \xB7 {model}",
  assistModelChat: "Follow Chat model",
  assistModelLoading: "Loading models\u2026",
  assistProviderDefault: "Model default",
  assistAI: "Suggested reply",
  assistUnknown: "Unknown speaker",
  speakerNumber: "Speaker {number}",
  assistStatus_pending: "Pending",
  assistStatus_complete: "Complete",
  assistStatus_failed: "Failed",
  assistStatus_cancelled: "Cancelled",
  assistStatus_stale: "Stale",
  assistCodeCopy: "Copy",
  assistCodeCopied: "Copied",
  assistFootnotes: "Footnotes",
  title: "Meeting mode",
  description: "Transcribe a meeting live with speaker labels",
  view: "Meeting",
  meetingTitle: "Meeting {m}/{d} {HH}:{mm}",
  provider: "Speech provider",
  refineProvider: "Re-transcription provider",
  language: "Language",
  sources: "Audio sources",
  mic: "My microphone",
  micDevice: "Microphone",
  micDefault: "System default",
  others: "System audio",
  othersSystem: "Computer playback (desktop)",
  othersDisplay: "Shared audio (browser)",
  othersDevice: "Input device (virtual audio)",
  start: "Start meeting",
  starting: "Connecting to the speech provider\u2026",
  stop: "End meeting",
  stopping: "Ending\u2026",
  recording: "Recording",
  stopped: "Meeting ended",
  idle: "Not started",
  disconnected: "Disconnected from the Host.",
  reconnect: "Reconnect",
  refineRunning: "Full-recording pass running: {provider}",
  refineDone: "Re-transcribed from the full recording: {provider}",
  refineFailed: "Full-recording pass failed: {message}",
  refineUpTo: "Re-transcribed up to {time}: {provider}",
  refineButton: "Re-transcribe recording",
  correctedUpTo: "Corrected by DeepSeek up to {time}",
  correctFailed: "DeepSeek correction failed: {message}",
  vocabulary: "{count} confirmed",
  vocabularyHint: "All meetings share this dictionary. Add company names, abbreviations and technical terms, or review terms learned through transcript correction. Confirmed terms can guide speech recognition and full-recording re-transcription. Candidate terms inform text correction.",
  vocabularyTerm: "Correct spelling",
  vocabularyHeardAs: "Often heard as (comma-separated, optional)",
  vocabularyAdd: "Add",
  vocabularyEmpty: "No terms yet.",
  vocabularyConfirmed: "Confirmed",
  vocabularyCandidate: "Candidate",
  vocabularyWas: "Heard as: {list}",
  vocabularyConfirm: "Confirm",
  vocabularyDelete: "Delete",
  vocabularyFailed: "Vocabulary action failed: {message}",
  refineHint: "Transcribes the whole recording again and replaces the live transcript.",
  segments: "{count} segments recorded",
  partial: "Transcribing\u2026",
  noTranscript: "No meeting transcript yet. Choose your audio sources and speech provider in Meeting controls, then start the meeting.",
  me: "me",
  keys: "API keys",
  keyConfigured: "Configured",
  keyMissing: "Not configured",
  keySave: "Save",
  keyPlaceholder: "Paste {ref}",
  keySaved: "Key saved.",
  keyFailed: "Saving the key failed: {message}",
  speechLoading: "Loading service configuration\u2026",
  speechLookupFailed: "Could not load the speech service configuration.",
  speechUnavailable: "There are no speech services available to set up.",
  speechSetupTitle: "Set up speech services",
  speechSetupClose: "Close setup",
  speechSetupPickerHint: "Choose a provider to get and add an API key.",
  speechVendor: "Provider",
  speechVendorConsole: "Open the {provider} console",
  speechVendorSteps: "Sign in or create an account, set up billing if needed, then create an API key and paste it here.",
  speechKeyLabel: "API key",
  speechManageKeys: "Manage API keys",
  speechKeyReadOnly: "This key is managed by the DSH host.",
  speechSaving: "Saving\u2026",
  speechSave: "Save and enable",
  speechSaveFailed: "Could not save the service credentials. Try again.",
  speechCloudSteps: "Enable the live or recorded transcription products you need in the provider console, then enter the credentials here.",
  speechActivate: "Activate speech services",
  speechAccountAppId: "Find your account AppID",
  speechFieldsInvalid: "Check the credential format and fill in all fields.",
  uplink: "Audio channel",
  uplinkConnecting: "Connecting",
  uplinkOpen: "Connected",
  uplinkClosed: "Disconnected",
  captureFailed: "Could not capture \u201C{source}\u201D: {message}",
  capturePreparing: "Opening audio sources\u2026",
  capturePermission: "The browser refused access. Allow the microphone or the share in the address bar.",
  captureNoAudio: "The share carried no audio. Share again with \u201CShare audio\u201D enabled.",
  captureUnavailable: "This browser cannot capture audio.",
  captureDesktopUnavailable: "Desktop audio is unavailable. Reopen DeepSeek Harness and try again.",
  captureSystemAudioPermission: "Allow DeepSeek Harness under System Settings \u2192 Privacy & Security \u2192 Screen & System Audio Recording \u2192 System Audio Recording Only, then quit and reopen the app.",
  captureScreenPermission: "Allow DeepSeek Harness under System Settings \u2192 Privacy & Security \u2192 Screen & System Audio Recording, then quit and reopen the app.",
  captureMicrophonePermission: "Allow DeepSeek Harness under System Settings \u2192 Privacy & Security \u2192 Microphone.",
  captureEnded: "Capture of \u201C{source}\u201D stopped.",
  alreadyActive: "This Session is already recording a meeting.",
  providerFailed: "The speech provider could not connect: {message}",
  unavailable: "The meeting no longer exists.",
  followEnded: "The meeting state stream ended. Reconnect to continue.",
  invalidFrame: "The meeting state could not be received. Reconnect to recover it.",
  hint: "The microphone captures sound in the room. System audio captures playback. You can enable both. Only audio from selected sources goes to the speech provider. System audio may include sound from other apps.",
  durationLabel: "Started {time}",
  level: "Level",
  language_en: "English",
  language_zh: "Chinese",
  language_auto: "Auto",
  languageAdd: "Add language",
  languageSearch: "Search languages or codes",
  languageNoMatch: "No matching languages to add from this provider.",
  languageNoMore: "This provider has no other languages to add.",
  languageNoOptions: "Choose a speech provider with a supported language list.",
  languagePickProvider: "Choose a speech provider to see its supported languages.",
  languageAutoHint: "The speech provider detects languages supported by its model.",
  languageUnsupported: "This provider cannot use this language as a hint.",
  languageRefineUnavailable: "The calibration provider does not support this language. You can transcribe or choose another calibration provider.",
  headphones: "I am wearing headphones",
  headphonesHint: "Without headphones, mic audio is checked segment by segment against your recorded voice, so someone else\u2019s words are not logged as yours.",
  enrollTitle: "Voice verification",
  enrollButton: "Record my voice",
  enrollAgain: "Record again",
  enrollRecording: "Recording\u2026 {seconds}/{total}s",
  enrollSaving: "Saving\u2026",
  enrollDone: "Voice sample saved.",
  enrollFailed: "Recording failed: {message}",
  enrolled: "Voice recorded",
  notEnrolled: "No voice recorded yet",
  myVoiceprint: "My voiceprint",
  enrollSave: "Save voiceprint",
  enrollCancel: "Cancel recording",
  enrollReady: "Recording finished. You can save your voiceprint.",
  enrollReadyReplace: "Recording finished. Save to update the sample for this language.",
  enrollReplaced: "Voice sample updated for this language.",
  enrollUnavailable: "The local voiceprint engine is unavailable.",
  enrollAfterMeeting: "Record or save your voiceprint after the meeting ends.",
  voiceSampleIntro: "Record a Chinese and an English sample to help Meetings recognize when you speak.",
  voiceSampleGroup: "Voice sample language",
  voiceSampleZh: "Chinese",
  voiceSampleEn: "English",
  voiceSampleCount: "{count}/2 recorded",
  voiceSampleReady: "Recorded",
  voiceSampleMissing: "To record",
  voiceLegacySample: "Your existing voiceprint is available. Add samples for language-specific matching.",
  voiceRecordingProgress: "Voice sample recording progress",
  enrollPrompt: "Read the passage at your normal pace. Each recording lasts {seconds} seconds.",
  playerPlay: "Play",
  playerPause: "Pause",
  playerPrevious: "Previous sentence",
  playerNext: "Next sentence",
  playerSeek: "Playback position",
  playerSpeed: "Playback speed",
  playerSentence: "One by one",
  playerSentenceHint: "Pause after each sentence; press Play for the next one",
  playerFailed: "The recording cannot play: {message}",
  playerPlayFrom: "Play from {time}",
  playerRecording: "Choose a recording",
  playerPart: "Part {n}",
  playerPlayRecording: "Play this recording",
  recordings: "Recordings",
  recordingsEmpty: "No saved recordings yet. They appear here after a meeting ends.",
  recordingDownload: "Download",
  recordingWhen: "{m}/{d} {HH}:{mm}",
  recordingFailed: "Download failed: {message}",
  downloadRecording: "Download recording",
  downloadTranscript: "Download transcript",
  enrollScriptZh: "\u6211\u4EEC\u5148\u770B\u770B\u8FD9\u5468\u7684\u8FDB\u5EA6\uFF0C\u804A\u804A\u9047\u5230\u7684\u95EE\u9898\uFF0C\u518D\u4E00\u8D77\u5B9A\u597D\u4E0B\u5468\u7684\u5B89\u6392\u3002",
  enrollScriptEn: "Let\u2019s start with a quick update on how things went this week. Then we can talk through any open questions and agree on what to do next."
};
var NS = "meeting";

// support/event-identity.ts
function meetingEventIdentity(event) {
  if (!event.type.startsWith("plugin:meeting/") && !event.type.startsWith("plugin:meeting-assistant/")) return event;
  return { ...event, type: event.type.slice("plugin:".length) };
}

// packages/ui-meeting/src/client/meeting-definitions.ts
var EMPTY_MEETING_SNAPSHOT = { meetings: [] };
var MEETING_DEFINITION_KIND = "meeting";
function segmentCoordinates(segment) {
  return JSON.stringify([segment.speaker, segment.startMs, segment.endMs]);
}
var meetingDefinition = {
  kind: MEETING_DEFINITION_KIND,
  target: "meeting",
  match: (incoming) => {
    const event = meetingEventIdentity(incoming);
    switch (event.type) {
      case "meeting/start":
        return { id: event.data.meetingId, role: "start" };
      case "meeting/segment":
      case "meeting/stop":
      case "meeting/refine-start":
      case "meeting/refined":
      case "meeting/refine-failed":
      case "meeting/corrected":
      case "meeting/correct-failed":
      case "meeting/summary":
      case "meeting/deleted":
        return { id: event.data.meetingId, role: "update" };
      default:
        return null;
    }
  },
  start: (_context, match) => {
    const event = meetingEventIdentity(match.event);
    if (event.type !== "meeting/start") throw new Error(`meeting Definition started on ${event.type}`);
    return {
      meetingId: event.data.meetingId,
      provider: event.data.provider,
      providerLabel: event.data.providerLabel,
      ...event.data.language === void 0 ? {} : { language: event.data.language },
      startedAt: event.time,
      segments: []
    };
  },
  update: (context, match) => {
    const event = meetingEventIdentity(match.event);
    if (event.type === "meeting/deleted") return { ...context.state, deleted: true, segments: [] };
    if (event.type === "meeting/summary") return { ...context.state, summary: event.data.summary };
    if (event.type === "meeting/segment") {
      if (context.state.refinedUntilMs !== void 0 && event.data.startMs < context.state.refinedUntilMs) return context.state;
      return {
        ...context.state,
        segments: [...context.state.segments, {
          seq: event.seq,
          source: event.data.source,
          speaker: event.data.speaker,
          text: event.data.text,
          startMs: event.data.startMs,
          endMs: event.data.endMs
        }]
      };
    }
    if (event.type === "meeting/stop") {
      return {
        ...context.state,
        stoppedAt: event.time,
        stopReason: event.data.reason,
        ...event.data.error === void 0 ? {} : { error: event.data.error }
      };
    }
    if (event.type === "meeting/refine-start") {
      return { ...context.state, refinement: { state: "running", providerLabel: event.data.providerLabel } };
    }
    if (event.type === "meeting/refined") {
      const range = event.data.range;
      const refined = event.data.segments.map((segment, index) => ({
        seq: event.seq + index / (event.data.segments.length + 1),
        source: event.data.source,
        speaker: segment.speaker,
        text: segment.text,
        startMs: segment.startMs,
        endMs: segment.endMs
      }));
      if (range === void 0) {
        const { refinedUntilMs: _live, ...whole } = context.state;
        return { ...whole, refinement: { state: "done", providerLabel: event.data.providerLabel }, segments: refined };
      }
      return {
        ...context.state,
        refinement: { state: "done", providerLabel: event.data.providerLabel, upToMs: range.toMs },
        refinedUntilMs: Math.max(context.state.refinedUntilMs ?? 0, range.toMs),
        segments: [...context.state.segments.filter((segment) => segment.startMs < range.fromMs || segment.startMs >= range.toMs), ...refined]
      };
    }
    if (event.type === "meeting/corrected") {
      const range = event.data.range;
      const kept = [];
      const sources = /* @__PURE__ */ new Map();
      for (const segment of context.state.segments) {
        if (segment.startMs < range.fromMs || segment.startMs >= range.toMs) {
          kept.push(segment);
          continue;
        }
        const key = segmentCoordinates(segment);
        const sameCoordinates = sources.get(key);
        if (sameCoordinates === void 0) sources.set(key, [segment.source]);
        else sameCoordinates.push(segment.source);
      }
      const fallbackSource = kept[0]?.source ?? context.state.segments[0]?.source ?? "mic";
      const corrected = event.data.segments.map((segment, index) => ({
        seq: event.seq + index / (event.data.segments.length + 1),
        source: sources.get(segmentCoordinates(segment))?.shift() ?? fallbackSource,
        speaker: segment.speaker,
        text: segment.text,
        startMs: segment.startMs,
        endMs: segment.endMs
      }));
      const upToMs = event.data.backfill === true ? context.state.correction?.upToMs : Math.max(context.state.correction?.upToMs ?? 0, range.toMs);
      return {
        ...context.state,
        correction: { state: "done", ...upToMs === void 0 ? {} : { upToMs } },
        segments: [...kept, ...corrected].sort((left, right) => left.startMs - right.startMs)
      };
    }
    if (event.type === "meeting/correct-failed") {
      const upToMs = context.state.correction?.upToMs;
      return { ...context.state, correction: { state: "failed", error: event.data.error, ...upToMs === void 0 ? {} : { upToMs } } };
    }
    if (event.type === "meeting/refine-failed") {
      return { ...context.state, refinement: { state: "failed", providerLabel: event.data.providerLabel, error: event.data.error } };
    }
    return context.state;
  },
  buildViewNode: (context) => {
    if (context.state === void 0) return null;
    return { key: context.key, kind: context.kind, id: context.id, target: "meeting", data: context.state };
  }
};
var MeetingSnapshotBuilder = class {
  empty = EMPTY_MEETING_SNAPSHOT;
  nodes = /* @__PURE__ */ new Map();
  /** @param input - complete node set. @returns the rebuilt snapshot. */
  replace(input) {
    this.nodes.clear();
    for (const node of input.nodes) this.nodes.set(node.key, node.data);
    return this.snapshot();
  }
  /** @param input - changed nodes. @returns the updated snapshot. */
  apply(input) {
    for (const node of input.upserts) this.nodes.set(node.key, node.data);
    return this.snapshot();
  }
  snapshot() {
    return { meetings: [...this.nodes.values()].filter((meeting) => !meeting.deleted).sort((left, right) => left.startedAt - right.startedAt) };
  }
};
var meetingViewDefinition = {
  target: "meeting",
  create: () => new MeetingSnapshotBuilder(),
  isActive: (snapshot) => snapshot.meetings.length > 0
};
function registerMeetingConversation(ctx) {
  ctx.uiConversation.events.register(meetingDefinition);
  ctx.uiConversation.views.register(meetingViewDefinition);
}

// packages/ui-meeting/src/client/index.ts
function apply2(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "ui-meeting: dictionaries");
  registerMeetingConversation(ctx);
}

// packages/ui-meeting/src/client/MeetingTab.tsx
var import_react4 = require("react");
var import_dsh_client_ui_primitives3 = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/ui-meeting/src/client/audio-capture.ts
var import_dsh_client_store3 = require("@deepseek-ai/dsh-client-store");

// packages/ui-meeting/src/client/pcm-worklet.ts
var PCM_WORKLET_NAME = "dsh-pcm-worklet";
function pcmWorklet() {
  const FRAME = 1600;
  class PcmProcessor extends AudioWorkletProcessor {
    buffer = new Int16Array(FRAME);
    offset = 0;
    process(inputs) {
      const channel = inputs[0]?.[0];
      if (channel === void 0) return true;
      for (const sample of channel) {
        const clamped = Math.max(-1, Math.min(1, sample));
        this.buffer[this.offset] = clamped < 0 ? clamped * 32768 : clamped * 32767;
        this.offset += 1;
        if (this.offset === FRAME) {
          const frame = this.buffer.buffer.slice(0);
          this.port.postMessage(frame, [frame]);
          this.offset = 0;
        }
      }
      return true;
    }
  }
  registerProcessor("dsh-pcm-worklet", PcmProcessor);
}
function pcmWorkletSource() {
  return `(${pcmWorklet.toString()})()`;
}

// packages/ui-meeting/src/client/audio-capture.ts
var CaptureError = class extends Error {
  /**
   * @param code - capture failure or the specific desktop permission needed.
   * @param cause - underlying browser or desktop error.
   */
  constructor(code, cause) {
    super(code, cause === void 0 ? void 0 : { cause });
    this.code = code;
    this.name = "CaptureError";
  }
  code;
};
function nativeCaptureError(error51) {
  const message = typeof error51 === "string" ? error51 : error51 instanceof Error ? error51.message : "";
  const code = /^\[([a-z-]+)\]/u.exec(message)?.[1];
  switch (code) {
    case "system-audio-permission":
    case "screen-recording-permission":
    case "microphone-permission":
      return new CaptureError(code, error51);
    default:
      return error51;
  }
}
function pageBrowser() {
  const desktop = globalThis;
  const nativeAudio = desktop.dshDesktopAudio;
  const nativeAudioMissing = nativeAudio === void 0 && typeof desktop.__TAURI_INTERNALS__?.invoke === "function";
  const mediaDevices = globalThis.navigator?.mediaDevices;
  if (mediaDevices === void 0 && nativeAudio === void 0 && !nativeAudioMissing) throw new CaptureError("unavailable");
  return {
    mediaDevices: mediaDevices ?? {
      enumerateDevices: () => Promise.resolve([]),
      getUserMedia: () => Promise.reject(new CaptureError("unavailable")),
      getDisplayMedia: () => Promise.reject(new CaptureError("unavailable"))
    },
    createContext: () => new AudioContext({ sampleRate: 16e3 }),
    ...nativeAudio === void 0 ? {} : { nativeAudio },
    ...nativeAudioMissing ? { nativeAudioMissing } : {}
  };
}
async function listInputDevices(browser) {
  const devices = await browser.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === "audioinput").map((device, index) => ({ deviceId: device.deviceId, label: device.label === "" ? `#${String(index + 1)}` : device.label }));
}
async function openStream(browser, source) {
  try {
    if (source.kind === "display") {
      if (typeof browser.mediaDevices.getDisplayMedia !== "function") throw new CaptureError("unavailable");
      const stream = await browser.mediaDevices.getDisplayMedia({ video: true, audio: true });
      if (stream.getAudioTracks().length === 0) {
        for (const track of stream.getTracks()) track.stop();
        throw new CaptureError("noAudio");
      }
      return stream;
    }
    if (typeof browser.mediaDevices.getUserMedia !== "function") throw new CaptureError("unavailable");
    const microphone = source.kind === "microphone";
    return await browser.mediaDevices.getUserMedia({
      audio: {
        ...source.deviceId === void 0 ? {} : { deviceId: { exact: source.deviceId } },
        channelCount: 1,
        echoCancellation: microphone,
        noiseSuppression: microphone,
        autoGainControl: microphone
      }
    });
  } catch (error51) {
    if (error51 instanceof CaptureError) throw error51;
    throw new CaptureError("permission", error51);
  }
}
async function startCapture(browser, source, onFrame, onEnded) {
  if (source.kind === "display" && browser.nativeAudioMissing) throw new CaptureError("desktop-audio-unavailable");
  if (browser.nativeAudio !== void 0 && (source.kind === "display" || source.kind === "microphone" && source.deviceId === void 0)) {
    const level2 = (0, import_dsh_client_store3.createSnapshotStore)(0);
    let stopped2 = false;
    try {
      const running = await browser.nativeAudio.start(source.kind === "display" ? "system" : "microphone", (frame) => {
        if (stopped2) return;
        level2.set(rms(new Int16Array(frame)));
        onFrame(frame);
      }, (error51) => {
        if (stopped2) return;
        stopped2 = true;
        onEnded(nativeCaptureError(error51));
      });
      return { level: level2, stop: () => {
        if (!stopped2) {
          stopped2 = true;
          running.stop();
        }
      } };
    } catch (error51) {
      throw nativeCaptureError(error51);
    }
  }
  const stream = await openStream(browser, source);
  const level = (0, import_dsh_client_store3.createSnapshotStore)(0);
  let context;
  let node;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    for (const track of stream.getTracks()) track.stop();
    if (node !== void 0) node.port.onmessage = null;
    for (const track of stream.getTracks()) track.removeEventListener("ended", ended);
    void context?.close().catch(() => {
    });
  };
  const ended = () => {
    if (!stopped) {
      stop();
      onEnded();
    }
  };
  try {
    context = browser.createContext();
    const url2 = URL.createObjectURL(new Blob([pcmWorkletSource()], { type: "text/javascript" }));
    try {
      await context.audioWorklet.addModule(url2);
    } finally {
      URL.revokeObjectURL(url2);
    }
    node = new AudioWorkletNode(context, PCM_WORKLET_NAME, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    node.port.onmessage = (message) => {
      if (stopped) return;
      level.set(rms(new Int16Array(message.data)));
      onFrame(message.data);
    };
    const silence = context.createGain();
    silence.gain.value = 0;
    context.createMediaStreamSource(stream).connect(node);
    node.connect(silence);
    silence.connect(context.destination);
    for (const track of stream.getTracks()) {
      track.addEventListener("ended", ended, { once: true });
    }
    await context.resume();
  } catch (error51) {
    stop();
    throw error51;
  }
  return { level, stop };
}
function rms(samples) {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const sample of samples) sum += (sample / 32768) ** 2;
  return Math.sqrt(sum / samples.length);
}

// packages/ui-meeting/src/client/meeting-download.ts
function requestDownload(url2, fileName = "") {
  const link = document.createElement("a");
  link.href = url2;
  link.download = fileName;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
  }
}
async function saveRecording(url2) {
  const head = await fetch(url2, { method: "HEAD" });
  if (!head.ok) throw new Error(`HTTP ${String(head.status)}`);
  requestDownload(url2);
}

// packages/ui-meeting/src/client/SpeechSetup.tsx
var import_react2 = require("react");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/asr/asr-cloud/src/catalog.ts
var cloudSpeech = {
  youdao: {
    label: "\u7F51\u6613\u6709\u9053\u667A\u4E91",
    fileLabel: "\u7F51\u6613\u6709\u9053\u667A\u4E91 \xB7 \u957F\u8BED\u97F3\u8F6C\u5199",
    ref: "YOUDAO_ASR_CREDENTIALS",
    console: "https://ai.youdao.com/console/",
    fields: [{ id: "appId", label: "App ID", secret: false }, { id: "appSecret", label: "App Secret", secret: true }]
  },
  bailian: {
    label: "\u963F\u91CC\u4E91\u767E\u70BC \xB7 Fun-ASR",
    fileLabel: "\u963F\u91CC\u4E91\u767E\u70BC \xB7 Fun-ASR-Flash",
    ref: "BAILIAN_ASR_CREDENTIALS",
    console: "https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key",
    fields: [{ id: "workspaceId", label: "Workspace ID\uFF08\u5317\u4EAC\uFF09", secret: false }, { id: "apiKey", label: "API Key", secret: true }]
  },
  tencent: {
    label: "\u817E\u8BAF\u4E91\u8BED\u97F3\u8BC6\u522B",
    fileLabel: "\u817E\u8BAF\u4E91 \xB7 \u5F55\u97F3\u6587\u4EF6\u8BC6\u522B\u6781\u901F\u7248",
    ref: "TENCENT_ASR_CREDENTIALS",
    console: "https://console.cloud.tencent.com/cam/capi",
    activate: "https://console.cloud.tencent.com/asr",
    account: "https://console.cloud.tencent.com/developer",
    fields: [{ id: "appId", label: "AppID", secret: false }, { id: "secretId", label: "SecretID", secret: false }, { id: "secretKey", label: "SecretKey", secret: true }]
  },
  doubao: {
    label: "\u8C46\u5305\u8BED\u97F3 \xB7 \u706B\u5C71\u5F15\u64CE",
    fileLabel: "\u8C46\u5305\u8BED\u97F3 \xB7 \u5F55\u97F3\u6587\u4EF6\u8BC6\u522B\u6781\u901F\u7248",
    ref: "VOLCENGINE_ASR_API_KEY",
    console: "https://console.volcengine.com/speech/new/setting/apikeys?projectName=default",
    activate: "https://console.volcengine.com/speech/new/setting/activate?projectName=default",
    fields: [{ id: "apiKey", label: "API Key", secret: true }]
  }
};
function cloudSpeechSetup(id) {
  return Object.hasOwn(cloudSpeech, id) ? cloudSpeech[id] : void 0;
}
function validCloudSpeechField(id, field, value) {
  if (!value || /[\r\n]/u.test(value)) return false;
  if (id === "bailian" && field === "workspaceId") return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(value);
  if (id === "tencent" && field === "appId") return /^\d+$/u.test(value);
  return true;
}

// packages/ui-meeting/src/client/meeting.module.css
var css = '.UFtPkG_panel {\n  box-sizing: border-box;\n  height: 100%;\n  color: var(--dsw-alias-label-primary);\n  flex-direction: column;\n  gap: 12px;\n  padding: 12px;\n  font-size: 13px;\n  display: flex;\n  overflow: auto;\n}\n\n.UFtPkG_status {\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  display: flex;\n}\n\n.UFtPkG_recordingDot {\n  corner-shape: round;\n  background: var(--dsw-alias-state-error-primary);\n  border-radius: 50%;\n  width: 8px;\n  height: 8px;\n  display: inline-block;\n}\n\n.UFtPkG_idleDot {\n  corner-shape: round;\n  background: var(--dsw-alias-label-tertiary);\n  border-radius: 50%;\n  width: 8px;\n  height: 8px;\n  display: inline-block;\n}\n\n.UFtPkG_muted {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.UFtPkG_ok {\n  color: #2e9e5b;\n}\n\n.UFtPkG_error {\n  overflow-wrap: anywhere;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-module-platform);\n  border-radius: 6px;\n  margin: 0;\n  padding: 8px 10px;\n}\n\n.UFtPkG_group {\n  border: .5px solid var(--dsw-alias-border-l2);\n  border-radius: 8px;\n  flex-direction: column;\n  gap: 8px;\n  margin: 0;\n  padding: 10px 12px;\n  display: flex;\n}\n\n.UFtPkG_legend {\n  color: var(--dsw-alias-label-secondary);\n  cursor: default;\n  padding: 0 4px;\n  font-size: 12px;\n}\n\n.UFtPkG_sourceLabel {\n  align-items: center;\n  gap: 8px;\n  display: flex;\n  position: relative;\n}\n\n.UFtPkG_sourceHelp {\n  border: 1px solid var(--dsw-alias-border-l2);\n  width: 24px;\n  height: 24px;\n  color: var(--dsw-alias-label-secondary);\n  font: inherit;\n  background: none;\n  border-radius: 50%;\n}\n\n.UFtPkG_sourceHelp:hover, .UFtPkG_sourceHelp:focus-visible {\n  background: var(--dsw-alias-bg-module-platform);\n}\n\n.UFtPkG_sourceExplanation {\n  top: calc(100% + 4px);\n  z-index: 4;\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-alias-bg-base, #fff);\n  max-width: min(270px, 100%);\n  color: var(--dsw-alias-label-primary);\n  pointer-events: none;\n  border-radius: 8px;\n  padding: 9px 11px;\n  font-size: 12px;\n  line-height: 1.55;\n  display: none;\n  position: absolute;\n  inset-inline-start: 0;\n  box-shadow: 0 6px 18px #0002;\n}\n\n.UFtPkG_sourceHelp:is(:hover, :focus-visible) + .UFtPkG_sourceExplanation:not([hidden]) {\n  display: block;\n}\n\n.UFtPkG_select, .UFtPkG_input {\n  box-sizing: border-box;\n  border: .5px solid var(--dsw-alias-border-l2);\n  width: 100%;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  font: inherit;\n  border-radius: 6px;\n  padding: 6px 8px;\n}\n\n.UFtPkG_actions {\n  gap: 8px;\n  display: flex;\n}\n\n.UFtPkG_languageRow {\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  display: flex;\n}\n\n.UFtPkG_languagePicker {\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 8px;\n  gap: 7px;\n  padding: 7px;\n  display: grid;\n}\n\n.UFtPkG_languagePicker input {\n  min-width: 0;\n  font: inherit;\n  color: inherit;\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: none;\n  border-radius: 5px;\n  padding: 5px 7px;\n}\n\n.UFtPkG_languagePicker ul {\n  max-height: 158px;\n  margin: 0;\n  padding: 0;\n  list-style: none;\n  overflow: auto;\n}\n\n.UFtPkG_languagePicker button {\n  width: 100%;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n  background: none;\n  border: 0;\n  border-radius: 5px;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 5px 7px;\n  display: flex;\n}\n\n.UFtPkG_languagePicker button:hover, .UFtPkG_languagePicker button:focus-visible {\n  background: var(--dsw-specific-sidebar-nav-item-hover, #7f7f7f1f);\n}\n\n.UFtPkG_languagePicker button small {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.UFtPkG_live {\n  flex-direction: column;\n  gap: 6px;\n  display: flex;\n}\n\n.UFtPkG_channel {\n  align-items: center;\n  gap: 8px;\n  display: flex;\n}\n\n.UFtPkG_channelName {\n  min-width: 6em;\n  font-weight: 600;\n}\n\n.UFtPkG_meter {\n  flex: 1;\n  height: 8px;\n}\n\n.UFtPkG_partialLine {\n  color: var(--dsw-alias-label-secondary);\n  margin: 0;\n  font-style: italic;\n}\n\n.UFtPkG_keys {\n  border: .5px solid var(--dsw-alias-border-l2);\n  border-radius: 8px;\n  flex-direction: column;\n  gap: 8px;\n  padding: 10px 12px;\n  display: flex;\n}\n\n.UFtPkG_keyRow {\n  grid-template-columns: 1fr auto;\n  align-items: center;\n  gap: 6px 8px;\n  display: grid;\n}\n\n.UFtPkG_keyRow .UFtPkG_input {\n  grid-column: 1;\n}\n\n.UFtPkG_serviceHint {\n  color: var(--dsw-alias-label-secondary);\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n}\n\n.UFtPkG_speechForm {\n  flex-direction: column;\n  gap: 14px;\n  display: flex;\n}\n\n.UFtPkG_speechForm label {\n  gap: 6px;\n  display: grid;\n}\n\n.UFtPkG_speechForm a {\n  color: var(--dsw-alias-link);\n  text-underline-offset: 3px;\n}\n\n.UFtPkG_speechForm a + p {\n  margin-top: 5px;\n}\n\n.UFtPkG_speechForm button[type="submit"] {\n  align-self: flex-start;\n}\n\n.UFtPkG_view {\n  box-sizing: border-box;\n  color: var(--dsw-alias-label-primary);\n  flex-direction: column;\n  gap: 16px;\n  padding: 16px 20px 32px;\n  font-size: 14px;\n  line-height: 1.55;\n  display: flex;\n}\n\n.UFtPkG_emptyView {\n  min-height: 40vh;\n  color: var(--dsw-alias-label-secondary);\n  text-align: center;\n  justify-content: center;\n  align-items: center;\n  padding: 24px;\n  display: flex;\n}\n\n.UFtPkG_meeting {\n  flex-direction: column;\n  gap: 4px;\n  display: flex;\n}\n\n.UFtPkG_meetingHeader {\n  border-bottom: .5px solid var(--dsw-alias-border-l2);\n  flex-wrap: wrap;\n  align-items: flex-start;\n  gap: 8px;\n  margin-bottom: 8px;\n  padding-bottom: 6px;\n  font-size: 12px;\n  display: flex;\n}\n\n.UFtPkG_meetingDetails {\n  flex-wrap: wrap;\n  flex: 18em;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n  display: flex;\n}\n\n.UFtPkG_meetingDownloads {\n  flex-wrap: wrap;\n  justify-content: flex-end;\n  gap: 6px;\n  margin-inline-start: auto;\n  display: flex;\n}\n\n.UFtPkG_player {\n  z-index: 2;\n  border: .5px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-alias-bg-base, #fff);\n  border-radius: 10px;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  margin: -8px 0 0;\n  padding: 8px 10px;\n  display: flex;\n  position: sticky;\n  top: 0;\n}\n\n.UFtPkG_playerButton {\n  width: 32px;\n  height: 32px;\n  color: var(--dsw-alias-label-primary);\n  cursor: pointer;\n  background: none;\n  border: 0;\n  border-radius: 8px;\n  justify-content: center;\n  align-items: center;\n  padding: 0;\n  display: inline-flex;\n}\n\n.UFtPkG_playerButton:hover {\n  background: var(--dsw-alias-bg-module-platform);\n}\n\n.UFtPkG_playerButton:disabled {\n  opacity: .4;\n  cursor: default;\n}\n\n.UFtPkG_playerPrimary {\n  color: var(--dsw-alias-bg-base, #fff);\n  background: var(--dsw-alias-label-primary);\n  border-radius: 50%;\n}\n\n.UFtPkG_playerPrimary:hover {\n  color: var(--dsw-alias-bg-base, #fff);\n  background: var(--dsw-alias-label-primary);\n}\n\n.UFtPkG_playerSeek {\n  min-width: 120px;\n  accent-color: var(--dsw-alias-label-primary);\n  flex: 160px;\n  margin: 0;\n}\n\n.UFtPkG_playerTime {\n  color: var(--dsw-alias-label-secondary);\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n  font-size: 12px;\n}\n\n.UFtPkG_playerSelect {\n  border: .5px solid var(--dsw-alias-border-l2);\n  max-width: 12em;\n  color: inherit;\n  font: inherit;\n  background: none;\n  border-radius: 6px;\n  padding: 4px 6px;\n  font-size: 12px;\n}\n\n.UFtPkG_playerRecording {\n  border: .5px solid var(--dsw-alias-border-l2);\n  max-width: 100%;\n  color: inherit;\n  font: inherit;\n  background: none;\n  border-radius: 6px;\n  flex: none;\n  padding: 6px 8px;\n  font-size: 12px;\n  font-weight: 500;\n}\n\n.UFtPkG_playMeeting {\n  border: .5px solid var(--dsw-alias-border-l2);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  cursor: pointer;\n  background: none;\n  border-radius: 6px;\n  padding: 2px 8px;\n  font-size: 12px;\n}\n\n.UFtPkG_playMeeting:hover {\n  background: var(--dsw-alias-bg-module-platform);\n}\n\n.UFtPkG_meeting {\n  scroll-margin-top: 72px;\n}\n\n.UFtPkG_playerToggle {\n  color: var(--dsw-alias-label-secondary);\n  white-space: nowrap;\n  cursor: pointer;\n  align-items: center;\n  gap: 4px;\n  font-size: 12px;\n  display: inline-flex;\n}\n\n.UFtPkG_playerError {\n  color: var(--dsw-alias-state-error-primary, #c0392b);\n  overflow-wrap: anywhere;\n  flex-basis: 100%;\n  margin: 0;\n  font-size: 12px;\n}\n\n.UFtPkG_clockButton {\n  height: fit-content;\n  color: var(--dsw-alias-label-tertiary);\n  font: inherit;\n  font-variant-numeric: tabular-nums;\n  font-size: 12px;\n  line-height: inherit;\n  cursor: pointer;\n  background: none;\n  border: 0;\n  justify-self: start;\n  padding: 0;\n}\n\n.UFtPkG_clockButton:hover {\n  color: var(--dsw-alias-label-primary);\n  text-decoration: underline;\n}\n\n.UFtPkG_sentence {\n  cursor: pointer;\n  border-radius: 3px;\n}\n\n.UFtPkG_sentence:hover {\n  background: var(--dsw-alias-bg-module-platform);\n}\n\n.UFtPkG_sentenceActive, .UFtPkG_sentenceActive:hover {\n  color: #1f1f1f;\n  -webkit-box-decoration-break: clone;\n  box-decoration-break: clone;\n  background: #ffe9a8;\n}\n\n[data-playing="true"] {\n  scroll-margin: 72px 0 180px;\n}\n\n.UFtPkG_row, .UFtPkG_rowMe, .UFtPkG_rowPartial {\n  border-radius: 6px;\n  grid-template-columns: 4em 6em 1fr;\n  gap: 0 10px;\n  margin: 0;\n  padding: 4px 8px;\n  display: grid;\n}\n\n.UFtPkG_rowMe {\n  background: var(--dsw-alias-bg-module-platform);\n}\n\n.UFtPkG_rowPartial {\n  color: var(--dsw-alias-label-secondary);\n  font-style: italic;\n}\n\n.UFtPkG_clock {\n  color: var(--dsw-alias-label-tertiary);\n  font-variant-numeric: tabular-nums;\n  font-size: 12px;\n  line-height: inherit;\n}\n\n.UFtPkG_speaker {\n  font-weight: 600;\n}\n\n.UFtPkG_speakerMe {\n  --meeting-speaker-color: #2f6fed;\n}\n\n.UFtPkG_speaker1 {\n  --meeting-speaker-color: #c2410c;\n}\n\n.UFtPkG_speaker2 {\n  --meeting-speaker-color: #7c3aed;\n}\n\n.UFtPkG_speaker3 {\n  --meeting-speaker-color: #0f766e;\n}\n\n.UFtPkG_speaker4 {\n  --meeting-speaker-color: #be185d;\n}\n\n.UFtPkG_speakerMe, .UFtPkG_speaker1, .UFtPkG_speaker2, .UFtPkG_speaker3, .UFtPkG_speaker4 {\n  color: var(--meeting-speaker-color);\n}\n\nbody[data-ds-dark-theme] .UFtPkG_speakerMe {\n  --meeting-speaker-color: #82aaff;\n}\n\nbody[data-ds-dark-theme] .UFtPkG_speaker1 {\n  --meeting-speaker-color: #fb9a69;\n}\n\nbody[data-ds-dark-theme] .UFtPkG_speaker2 {\n  --meeting-speaker-color: #c4a5ff;\n}\n\nbody[data-ds-dark-theme] .UFtPkG_speaker3 {\n  --meeting-speaker-color: #62d9cc;\n}\n\nbody[data-ds-dark-theme] .UFtPkG_speaker4 {\n  --meeting-speaker-color: #f38abc;\n}\n\n.UFtPkG_text {\n  overflow-wrap: anywhere;\n}\n\n.UFtPkG_voiceCount {\n  color: var(--dsw-alias-label-secondary);\n  font-variant-numeric: tabular-nums;\n  margin-inline-start: 8px;\n  font-size: 11px;\n}\n\n.UFtPkG_voicePanel {\n  border-top: 1px solid var(--dsw-alias-border-l2);\n  gap: 10px;\n  margin-top: 12px;\n  padding-top: 10px;\n  display: grid;\n}\n\n.UFtPkG_voiceHint {\n  color: var(--dsw-alias-label-secondary);\n  overflow-wrap: anywhere;\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n}\n\n.UFtPkG_voiceLanguages {\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 6px;\n  display: grid;\n}\n\n.UFtPkG_voiceLanguage {\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-alias-bg-base);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  cursor: pointer;\n  border-radius: 7px;\n  flex-wrap: wrap;\n  justify-content: space-between;\n  align-items: baseline;\n  gap: 2px 6px;\n  padding: 7px 8px;\n  display: flex;\n}\n\n.UFtPkG_voiceLanguage[aria-pressed="true"] {\n  border-color: var(--dsw-alias-link);\n  background: var(--dsw-alias-state-business-tertiary);\n  font-weight: 600;\n}\n\n.UFtPkG_voiceLanguage:focus-visible {\n  outline: 2px solid var(--dsw-alias-link);\n  outline-offset: 2px;\n}\n\n.UFtPkG_voiceLanguage:disabled {\n  cursor: default;\n}\n\n.UFtPkG_voiceLanguage small {\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  font-weight: 400;\n}\n\n.UFtPkG_voiceLanguage small[data-recorded="true"] {\n  color: var(--dsw-alias-link);\n}\n\n.UFtPkG_enrollScript {\n  border-inline-start: 2px solid var(--dsw-alias-link);\n  background: var(--dsw-alias-bg-module-platform);\n  color: var(--dsw-alias-label-primary);\n  overflow-wrap: anywhere;\n  border-radius: 7px;\n  margin: 0;\n  padding: 10px 12px;\n  line-height: 1.75;\n}\n\n.UFtPkG_voiceProgress {\n  width: 100%;\n  height: 5px;\n  accent-color: var(--dsw-alias-link);\n}\n\n.UFtPkG_voicePanel .UFtPkG_actions {\n  flex-wrap: wrap;\n}\n';
if (typeof document !== "undefined") {
  const tag = document.createElement("style");
  tag.dataset.plugin = "dsh-meeting-mode";
  tag.textContent = css;
  document.head.appendChild(tag);
}
var meeting_default = { "actions": "UFtPkG_actions", "channel": "UFtPkG_channel", "channelName": "UFtPkG_channelName", "clock": "UFtPkG_clock", "clockButton": "UFtPkG_clockButton", "emptyView": "UFtPkG_emptyView", "enrollScript": "UFtPkG_enrollScript", "error": "UFtPkG_error", "group": "UFtPkG_group", "idleDot": "UFtPkG_idleDot", "input": "UFtPkG_input", "keyRow": "UFtPkG_keyRow", "keys": "UFtPkG_keys", "languagePicker": "UFtPkG_languagePicker", "languageRow": "UFtPkG_languageRow", "legend": "UFtPkG_legend", "live": "UFtPkG_live", "meeting": "UFtPkG_meeting", "meetingDetails": "UFtPkG_meetingDetails", "meetingDownloads": "UFtPkG_meetingDownloads", "meetingHeader": "UFtPkG_meetingHeader", "meter": "UFtPkG_meter", "muted": "UFtPkG_muted", "ok": "UFtPkG_ok", "panel": "UFtPkG_panel", "partialLine": "UFtPkG_partialLine", "playMeeting": "UFtPkG_playMeeting", "player": "UFtPkG_player", "playerButton": "UFtPkG_playerButton", "playerError": "UFtPkG_playerError", "playerPrimary": "UFtPkG_playerPrimary", "playerRecording": "UFtPkG_playerRecording", "playerSeek": "UFtPkG_playerSeek", "playerSelect": "UFtPkG_playerSelect", "playerTime": "UFtPkG_playerTime", "playerToggle": "UFtPkG_playerToggle", "recordingDot": "UFtPkG_recordingDot", "row": "UFtPkG_row", "rowMe": "UFtPkG_rowMe", "rowPartial": "UFtPkG_rowPartial", "select": "UFtPkG_select", "sentence": "UFtPkG_sentence", "sentenceActive": "UFtPkG_sentenceActive", "serviceHint": "UFtPkG_serviceHint", "sourceExplanation": "UFtPkG_sourceExplanation", "sourceHelp": "UFtPkG_sourceHelp", "sourceLabel": "UFtPkG_sourceLabel", "speaker": "UFtPkG_speaker", "speaker1": "UFtPkG_speaker1", "speaker2": "UFtPkG_speaker2", "speaker3": "UFtPkG_speaker3", "speaker4": "UFtPkG_speaker4", "speakerMe": "UFtPkG_speakerMe", "speechForm": "UFtPkG_speechForm", "status": "UFtPkG_status", "text": "UFtPkG_text", "view": "UFtPkG_view", "voiceCount": "UFtPkG_voiceCount", "voiceHint": "UFtPkG_voiceHint", "voiceLanguage": "UFtPkG_voiceLanguage", "voiceLanguages": "UFtPkG_voiceLanguages", "voicePanel": "UFtPkG_voicePanel", "voiceProgress": "UFtPkG_voiceProgress" };

// packages/ui-meeting/src/client/SpeechSetup.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var CONSOLES = {
  xai: "https://console.x.ai/",
  assemblyai: "https://www.assemblyai.com/dashboard"
};
var SINGLE_KEY = [{ id: "apiKey", secret: true }];
function SpeechServicePickers({ services, openSetup, disabled, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_jsx_runtime2.Fragment, { children: ["recognition", "refine"].map((kind) => {
    const label = t(kind === "recognition" ? "provider" : "refineProvider");
    const chosen = kind === "recognition" ? services.recognitionId : services.refineId;
    const providers = services.providers.filter((provider) => kind !== "refine" || provider.fileLabel !== void 0);
    const available = providers.filter((provider) => services.states[provider.credentialRef]?.configured === true);
    const unconfigured = providers.filter((provider) => services.states[provider.credentialRef]?.configured !== true);
    const providerLabel = (provider) => kind === "refine" ? provider.fileLabel : provider.label;
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("fieldset", { className: meeting_default.group, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("legend", { className: meeting_default.legend, children: label }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("select", { className: meeting_default.select, "aria-label": label, value: chosen, disabled: disabled || services.loading || services.failed, onChange: (event) => {
        const value = event.currentTarget.value;
        const provider = unconfigured.find((item) => `setup:${item.id}` === value);
        if (provider !== void 0) openSetup(kind, provider.id);
        else if (available.some((item) => item.id === value)) services.select(kind, value);
      }, children: [
        chosen === "" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "", disabled: true, children: t(services.loading ? "speechLoading" : "keyMissing") }),
        available.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: provider.id, children: providerLabel(provider) }, provider.id)),
        !services.loading && !services.failed && unconfigured.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("optgroup", { label: t("speechSetupTitle"), children: unconfigured.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: `setup:${provider.id}`, children: providerLabel(provider) }, provider.id)) })
      ] }),
      chosen === "" && !services.loading && !services.failed && providers.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: meeting_default.serviceHint, children: t("speechSetupPickerHint") })
    ] }, kind);
  }) });
}
function SpeechSetup({ services, selection, close, t }) {
  const providers = services.providers.filter((item) => selection.kind !== "refine" || item.fileLabel !== void 0);
  const [id, setId] = (0, import_react2.useState)(selection.providerId ?? providers.find((item) => services.states[item.credentialRef]?.configured !== true)?.id ?? providers[0]?.id);
  const provider = providers.find((item) => item.id === id) ?? providers[0];
  const [busy, setBusy] = (0, import_react2.useState)(false);
  const [failed, setFailed] = (0, import_react2.useState)(false);
  const [invalid, setInvalid] = (0, import_react2.useState)(false);
  const submitting = (0, import_react2.useRef)(false);
  const status = provider === void 0 ? void 0 : services.states[provider.credentialRef];
  const cloud = provider === void 0 ? void 0 : cloudSpeechSetup(provider.id);
  const fields = cloud?.fields ?? SINGLE_KEY;
  const consoleUrl = provider === void 0 ? void 0 : cloud?.console ?? CONSOLES[provider.id];
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Modal, { open: true, title: t("speechSetupTitle"), closeLabel: t("speechSetupClose"), onClose: () => {
    if (!submitting.current) close();
  }, children: services.loading ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { role: "status", children: t("speechLoading") }) : services.failed ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { role: "alert", children: t("speechLookupFailed") }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", variant: "outline", onClick: services.retry, children: t("reconnect") })
  ] }) : provider === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: t("speechUnavailable") }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("form", { className: meeting_default.speechForm, onSubmit: (event) => {
    event.preventDefault();
    if (submitting.current || status?.writable === false) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const values = fields.map(({ id: id2 }) => [id2, String(data.get(id2) ?? "").trim()]);
    if (values.some(([field, value]) => !validCloudSpeechField(provider.id, field, value))) {
      setInvalid(true);
      return;
    }
    const key = values.length === 1 ? values[0][1] : JSON.stringify(Object.fromEntries(values));
    submitting.current = true;
    setBusy(true);
    setFailed(false);
    setInvalid(false);
    void services.save(provider, key, selection.kind).then((saved) => {
      if (!saved) {
        setFailed(true);
        return;
      }
      form.reset();
      close();
    }, () => {
      setFailed(true);
    }).finally(() => {
      submitting.current = false;
      setBusy(false);
    });
  }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { children: [
      t("speechVendor"),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("select", { className: meeting_default.select, value: provider.id, disabled: busy, onChange: (event) => {
        setFailed(false);
        setInvalid(false);
        setId(event.currentTarget.value);
      }, children: providers.map((item) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: item.id, children: item.label }, item.id)) })
    ] }),
    consoleUrl && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("a", { href: consoleUrl, target: "_blank", rel: "noopener noreferrer", children: t("speechVendorConsole", { provider: provider.label }) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: meeting_default.serviceHint, children: t(cloud ? "speechCloudSteps" : "speechVendorSteps") }),
      cloud && "activate" in cloud && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: meeting_default.actions, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("a", { href: cloud.activate, target: "_blank", rel: "noopener noreferrer", children: t("speechActivate") }),
        "account" in cloud && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("a", { href: cloud.account, target: "_blank", rel: "noopener noreferrer", children: t("speechAccountAppId") })
      ] })
    ] }),
    fields.map((field) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { children: [
      "label" in field ? field.label : t("speechKeyLabel"),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "input",
        {
          name: field.id,
          className: meeting_default.input,
          type: field.secret ? "password" : "text",
          autoComplete: "off",
          spellCheck: false,
          placeholder: cloud ? void 0 : t("keyPlaceholder", { ref: provider.credentialRef }),
          disabled: busy || status?.writable === false,
          required: true
        }
      )
    ] }, field.id)),
    status?.writable === false ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: meeting_default.serviceHint, children: t("speechKeyReadOnly") }) : status?.configured && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: meeting_default.serviceHint, children: t("keyConfigured") }),
    failed && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: meeting_default.error, role: "alert", children: t("speechSaveFailed") }),
    invalid && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: meeting_default.error, role: "alert", children: t("speechFieldsInvalid") }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "submit", variant: "primary", disabled: busy || status?.writable === false, children: t(busy ? "speechSaving" : "speechSave") })
  ] }, provider.id) });
}

// packages/ui-meeting/src/client/MeetingLanguages.tsx
var import_react3 = require("react");
var import_dsh_client_ui_primitives2 = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/asr/asr/src/languages.ts
var BASIC_SPEECH_LANGUAGES = ["en", "zh"];
function isSpeechLanguage(value) {
  return typeof value === "string" && /^(?:auto|[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*)$/u.test(value) && value.length <= 32;
}
function chooseSpeechLanguage(supported, preference, fallback) {
  return [preference, fallback, "auto", ...supported].find(
    (code) => code !== void 0 && supported.includes(code)
  );
}

// packages/ui-meeting/src/client/MeetingLanguages.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var BASE = ["auto", "en", "zh"];
var LANGUAGE_KEY = "dsh-meeting:language";
var ADDED_KEY = "dsh-meeting:added-languages";
function rememberedLanguage() {
  try {
    const code = globalThis.localStorage?.getItem(LANGUAGE_KEY);
    return isSpeechLanguage(code) ? code : void 0;
  } catch {
    return void 0;
  }
}
function rememberLanguage(code) {
  try {
    globalThis.localStorage?.setItem(LANGUAGE_KEY, code);
  } catch {
  }
}
function rememberedAdditions() {
  try {
    const stored = JSON.parse(globalThis.localStorage?.getItem(ADDED_KEY) ?? "[]");
    return Array.isArray(stored) ? [...new Set(stored.filter(isSpeechLanguage))].filter((code) => !BASE.includes(code)) : [];
  } catch {
    return [];
  }
}
var searchKey = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
function MeetingLanguages({ supported, selected, choose, disabled, configured, t }) {
  const [added, setAdded] = (0, import_react3.useState)(rememberedAdditions);
  const [open, setOpen] = (0, import_react3.useState)(false);
  const [query, setQuery] = (0, import_react3.useState)("");
  const listId = (0, import_react3.useId)();
  const locale = t("language") === "\u8BED\u8A00" ? "zh-CN" : "en";
  const names = new Intl.DisplayNames(locale, { type: "language" });
  const english = new Intl.DisplayNames("en", { type: "language" });
  const label = (code) => code === "auto" ? t("language_auto") : code === "en" ? t("language_en") : code === "zh" ? t("language_zh") : names.of(code) ?? code;
  const pinned = [.../* @__PURE__ */ new Set([...BASE, ...added.filter((code) => supported.includes(code)), ...selected ? [selected] : []])];
  const available = supported.filter((code) => !pinned.includes(code));
  const search = searchKey(query);
  const shortSearch = /^[a-z]{2,3}$/u.test(search);
  const matches = (value) => shortSearch ? searchKey(value).startsWith(search) : searchKey(value).includes(search);
  const matching = available.map((code) => ({
    code,
    title: label(code),
    native: new Intl.DisplayNames(code, { type: "language" }).of(code) ?? code
  })).filter(({ code, title, native }) => [code, title, native, english.of(code) ?? code].some(matches)).sort((left, right) => left.title.localeCompare(right.title, locale));
  function add(code) {
    if (!available.includes(code)) return;
    const next = [...added, code];
    setAdded(next);
    try {
      globalThis.localStorage?.setItem(ADDED_KEY, JSON.stringify(next));
    } catch {
    }
    choose(code);
    setOpen(false);
    setQuery("");
  }
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("fieldset", { className: meeting_default.group, disabled: disabled || !configured, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("legend", { className: meeting_default.legend, children: t("language") }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: meeting_default.languageRow, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: meeting_default.languageRow, role: "radiogroup", "aria-label": t("language"), children: pinned.map((code) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        import_dsh_client_ui_primitives2.Button,
        {
          size: "sm",
          variant: selected === code ? "primary" : "outline",
          role: "radio",
          "aria-checked": selected === code,
          disabled: !supported.includes(code),
          title: supported.includes(code) ? void 0 : t("languageUnsupported"),
          onClick: () => choose(code),
          children: label(code)
        },
        code
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
        import_dsh_client_ui_primitives2.Button,
        {
          size: "sm",
          variant: "outline",
          "aria-expanded": open && available.length > 0,
          "aria-controls": listId,
          disabled: available.length === 0,
          title: available.length === 0 ? t("languageNoMore") : void 0,
          onClick: () => {
            setOpen((value) => !value);
            setQuery("");
          },
          children: [
            "+ ",
            t("languageAdd")
          ]
        }
      )
    ] }),
    !configured && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { className: meeting_default.muted, children: t("languagePickProvider") }),
    configured && supported.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { className: meeting_default.muted, children: t("languageNoOptions") }),
    configured && selected === "auto" && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { className: meeting_default.muted, children: t("languageAutoHint") }),
    open && available.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
      "div",
      {
        id: listId,
        className: meeting_default.languagePicker,
        onKeyDown: (event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            setOpen(false);
          }
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "input",
            {
              autoFocus: true,
              type: "search",
              "aria-label": t("languageSearch"),
              placeholder: t("languageSearch"),
              value: query,
              onChange: (event) => setQuery(event.currentTarget.value)
            }
          ),
          matching.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { className: meeting_default.muted, role: "status", children: t("languageNoMatch") }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("ul", { children: matching.map(({ code, title }) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("button", { type: "button", onClick: () => add(code), children: [
            title,
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("small", { children: code })
          ] }) }, code)) })
        ]
      }
    )
  ] });
}

// packages/ui-meeting/src/client/speaker-label.ts
function speakerLabel(speaker, t) {
  if (speaker === "me") return t("me");
  const number4 = /^S(\d+)$/.exec(speaker)?.[1];
  if (number4 !== void 0) return t("speakerNumber", { number: number4 });
  return speaker && speaker !== "unknown" ? speaker : t("assistUnknown");
}

// packages/ui-meeting/src/client/MeetingTab.tsx
var import_jsx_runtime4 = require("react/jsx-runtime");
var FRAMES_PER_SECOND = 10;
var ENROLL_SECONDS = 12;
var ENROLL_FRAME_COUNT = ENROLL_SECONDS * FRAMES_PER_SECOND;
function captureMessage(t, error51) {
  if (error51 instanceof CaptureError) {
    switch (error51.code) {
      case "permission":
        return t("capturePermission");
      case "noAudio":
        return t("captureNoAudio");
      case "unavailable":
        return t("captureUnavailable");
      case "desktop-audio-unavailable":
        return t("captureDesktopUnavailable");
      case "system-audio-permission":
        return t("captureSystemAudioPermission");
      case "screen-recording-permission":
        return t("captureScreenPermission");
      case "microphone-permission":
        return t("captureMicrophonePermission");
    }
  }
  return error51 instanceof Error ? error51.message : String(error51);
}
function sharedAudioChoice(browser) {
  try {
    const media = browser();
    if (media.nativeAudio !== void 0 || media.nativeAudioMissing) return "othersSystem";
    if (typeof media.mediaDevices.getDisplayMedia === "function") return "othersDisplay";
  } catch {
  }
  return void 0;
}
function AudioSourceHelp({ label, text, children }) {
  const id = (0, import_react4.useId)();
  const [dismissed, setDismissed] = (0, import_react4.useState)(false);
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: meeting_default.sourceLabel, children: [
    children,
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      "button",
      {
        type: "button",
        className: meeting_default.sourceHelp,
        "aria-label": label,
        "aria-describedby": id,
        onMouseLeave: () => setDismissed(false),
        onBlur: () => setDismissed(false),
        onKeyDown: (event) => {
          if (event.key === "Escape") setDismissed(true);
        },
        children: "?"
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: meeting_default.sourceExplanation, role: "tooltip", id, hidden: dismissed, children: text })
  ] });
}
function MeetingTab({ useMeetingState, view, browser, speechServices, openSpeechSetup, t }) {
  const state = useMeetingState((value) => value);
  const sharedAudio = sharedAudioChoice(browser);
  const [micEnabled, setMicEnabled] = (0, import_react4.useState)(true);
  const [micDevice, setMicDevice] = (0, import_react4.useState)("");
  const [othersEnabled, setOthersEnabled] = (0, import_react4.useState)(sharedAudio !== void 0);
  const [othersMode, setOthersMode] = (0, import_react4.useState)("display");
  const [othersDevice, setOthersDevice] = (0, import_react4.useState)("");
  const [voiceprints, setVoiceprints] = (0, import_react4.useState)();
  const [voiceBusy, setVoiceBusy] = (0, import_react4.useState)(false);
  const [language, setLanguage] = (0, import_react4.useState)(rememberedLanguage);
  const [devices, setDevices] = (0, import_react4.useState)([]);
  const [captureError, setCaptureError] = (0, import_react4.useState)(void 0);
  const captures = (0, import_react4.useRef)(/* @__PURE__ */ new Map());
  const generation = (0, import_react4.useRef)(0);
  const acquiring = (0, import_react4.useRef)(false);
  const [preparing, setPreparing] = (0, import_react4.useState)(false);
  const [levels, setLevels] = (0, import_react4.useState)({});
  (0, import_react4.useEffect)(() => view.mount(), [view]);
  (0, import_react4.useEffect)(() => {
    void view.loadEnvironment();
  }, [view]);
  (0, import_react4.useEffect)(() => {
    let cancelled = false;
    void view.voiceprintStatus().then((status2) => {
      if (cancelled) return;
      setVoiceprints((previous) => ({
        legacy: status2.legacy,
        zh: status2.zh || previous?.zh === true,
        en: status2.en || previous?.en === true
      }));
    }, () => {
    });
    return () => {
      cancelled = true;
    };
  }, [view]);
  (0, import_react4.useEffect)(() => {
    let media;
    try {
      media = browser();
    } catch {
      return;
    }
    let cancelled = false;
    void listInputDevices(media).then((found) => {
      if (!cancelled) setDevices(found);
    }, () => {
    });
    return () => {
      cancelled = true;
    };
  }, [browser]);
  const environment = state.environment;
  const chosenProvider = speechServices.recognitionId;
  const chosenRefineProvider = speechServices.refineId;
  const provider = speechServices.providers.find((item) => item.id === chosenProvider);
  const supportedLanguages = chosenProvider ? provider?.languages ?? BASIC_SPEECH_LANGUAGES : [];
  const chosenLanguage = chooseSpeechLanguage(supportedLanguages, language, environment?.defaultLanguage ?? "en");
  const refineProvider = speechServices.providers.find((item) => item.id === chosenRefineProvider);
  const refineSupportsLanguage = chosenLanguage === void 0 || (refineProvider?.fileLanguages ?? BASIC_SPEECH_LANGUAGES).includes(chosenLanguage);
  const startRefineProvider = refineSupportsLanguage && chosenRefineProvider ? chosenRefineProvider : null;
  const stopCaptures = (0, import_react4.useCallback)(() => {
    generation.current += 1;
    for (const capture2 of captures.current.values()) capture2.stop();
    captures.current.clear();
    setLevels({});
  }, []);
  (0, import_react4.useEffect)(() => {
    if (state.phase === "stopped" || state.phase === "failed" || state.phase === "stopping") stopCaptures();
  }, [state.phase, stopCaptures]);
  (0, import_react4.useEffect)(() => () => {
    stopCaptures();
  }, [stopCaptures]);
  const capture = (0, import_react4.useCallback)(async (source, target) => {
    const attempt = generation.current;
    let media;
    try {
      media = browser();
    } catch (error52) {
      setCaptureError(t("captureFailed", { source: t(source), message: captureMessage(t, error52) }));
      return false;
    }
    try {
      const running = await startCapture(media, target, (frame) => {
        view.send(source, frame);
      }, (error52) => {
        captures.current.get(source)?.stop();
        captures.current.delete(source);
        setLevels((current) => ({ ...current, [source]: 0 }));
        setCaptureError(error52 === void 0 ? t("captureEnded", { source: t(source) }) : t("captureFailed", { source: t(source), message: captureMessage(t, error52) }));
      });
      if (attempt !== generation.current) {
        running.stop();
        return false;
      }
      captures.current.get(source)?.stop();
      const unsubscribe = running.level.subscribe(() => {
        setLevels((current) => ({ ...current, [source]: running.level.getSnapshot() }));
      });
      captures.current.set(source, { level: running.level, stop: () => {
        unsubscribe();
        running.stop();
      } });
      void listInputDevices(media).then((found) => {
        if (attempt === generation.current) setDevices(found);
      }, () => {
      });
      return true;
    } catch (error52) {
      setCaptureError(t("captureFailed", { source: t(source), message: captureMessage(t, error52) }));
      return false;
    }
  }, [browser, t, view]);
  const start = (0, import_react4.useCallback)(async () => {
    if (acquiring.current || voiceBusy || chosenProvider === "" || chosenLanguage === void 0) return;
    acquiring.current = true;
    setPreparing(true);
    const attempt = generation.current;
    try {
      setCaptureError(void 0);
      const sources = { mic: micEnabled, others: othersEnabled };
      if (sources.mic && !await capture("mic", { kind: "microphone", ...micDevice === "" ? {} : { deviceId: micDevice } })) return;
      if (sources.others && !await capture("others", othersMode === "display" ? { kind: "display" } : { kind: "device", deviceId: othersDevice })) {
        stopCaptures();
        return;
      }
      await view.start({ provider: chosenProvider, language: chosenLanguage, sources, refineProvider: startRefineProvider });
      if (attempt !== generation.current) await view.stop();
      if (view.state.getSnapshot().phase !== "recording") stopCaptures();
    } finally {
      acquiring.current = false;
      setPreparing(false);
    }
  }, [
    capture,
    chosenLanguage,
    chosenProvider,
    startRefineProvider,
    micDevice,
    micEnabled,
    othersDevice,
    othersEnabled,
    othersMode,
    stopCaptures,
    view,
    voiceBusy
  ]);
  const stop = (0, import_react4.useCallback)(async () => {
    stopCaptures();
    await view.stop();
  }, [stopCaptures, view]);
  const changeSource = (source, target, accept) => {
    if (state.phase !== "recording") {
      accept();
      return;
    }
    if (acquiring.current) return;
    acquiring.current = true;
    setPreparing(true);
    setCaptureError(void 0);
    void capture(source, target).then((success2) => {
      if (success2) accept();
    }).finally(() => {
      acquiring.current = false;
      setPreparing(false);
    });
  };
  const busy = preparing || state.phase === "starting" || state.phase === "stopping";
  const recording = state.phase === "recording";
  const canStart = !busy && !voiceBusy && !recording && chosenProvider !== "" && chosenLanguage !== void 0 && (micEnabled || othersEnabled);
  const issue2 = state.issue;
  const error51 = issue2 === void 0 ? state.error : issue2 === "providerFailed" ? t("providerFailed", { message: state.error ?? "" }) : t(issue2);
  const busyStatus = t(state.phase === "starting" ? "starting" : state.phase === "stopping" ? "stopping" : "capturePreparing");
  const status = recording ? t("recording") : busy ? busyStatus : state.phase === "stopped" ? t("stopped") : t("idle");
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: meeting_default.panel, "data-meeting-tab": true, children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: meeting_default.status, role: "status", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: recording ? meeting_default.recordingDot : meeting_default.idleDot, "aria-hidden": "true" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: status }),
      state.info !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: meeting_default.muted, children: t("segments", { count: String(state.info.segments) }) }),
      !state.connected && state.phase !== "idle" && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "outline", size: "sm", onClick: () => {
        view.reconnect();
      }, children: t("reconnect") })
    ] }),
    (error51 !== void 0 || captureError !== void 0) && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.error, role: "alert", children: captureError ?? error51 }),
    !recording && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.muted, children: t("hint") }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("fieldset", { className: meeting_default.group, disabled: busy, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("legend", { className: meeting_default.legend, children: t("sources") }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(AudioSourceHelp, { label: t("audioSourceHelp", { source: t("roomMic") }), text: t("microphoneHelp"), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Checkbox, { disabled: recording, checked: micEnabled, onChange: setMicEnabled, label: t("roomMic") }) }),
      micEnabled && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("select", { className: meeting_default.select, "aria-label": t("micDevice"), value: micDevice, onChange: (event) => {
        const deviceId = event.target.value;
        changeSource("mic", { kind: "microphone", ...deviceId === "" ? {} : { deviceId } }, () => {
          setMicDevice(deviceId);
        });
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "", children: t("micDefault") }),
        devices.map((device) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: device.deviceId, children: device.label }, device.deviceId))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(AudioSourceHelp, { label: t("audioSourceHelp", { source: t("others") }), text: t("systemAudioHelp"), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Checkbox, { disabled: recording, checked: othersEnabled, onChange: setOthersEnabled, label: t("others") }) }),
      othersEnabled && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("select", { className: meeting_default.select, "aria-label": t("others"), value: othersMode, onChange: (event) => {
        const mode = event.target.value;
        changeSource("others", mode === "display" ? { kind: "display" } : { kind: "device", deviceId: othersDevice }, () => {
          setOthersMode(mode);
        });
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "display", children: t(sharedAudio ?? "othersDisplay") }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "device", children: t("othersDevice") })
      ] }),
      othersEnabled && othersMode === "device" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("select", { className: meeting_default.select, "aria-label": t("othersDevice"), value: othersDevice, onChange: (event) => {
        const deviceId = event.target.value;
        changeSource("others", { kind: "device", deviceId }, () => {
          setOthersDevice(deviceId);
        });
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "", children: t("micDefault") }),
        devices.map((device) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: device.deviceId, children: device.label }, device.deviceId))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.muted, role: "status", children: t(environment?.voiceprintProviderId !== void 0 && (voiceprints?.legacy || voiceprints?.zh || voiceprints?.en) ? "voiceMatchMode" : "allAsOther") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SpeechServicePickers, { services: speechServices, openSetup: openSpeechSetup, disabled: busy || recording, t }),
    speechServices.failed && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { role: "alert", children: t("speechLookupFailed") }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      MeetingLanguages,
      {
        supported: supportedLanguages,
        selected: chosenLanguage,
        disabled: busy || recording,
        configured: chosenProvider !== "",
        choose: (code) => {
          setLanguage(code);
          rememberLanguage(code);
        },
        t
      }
    ),
    chosenRefineProvider !== "" && !refineSupportsLanguage && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("small", { className: meeting_default.muted, children: t("languageRefineUnavailable") }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: meeting_default.actions, children: [
      recording ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "primary", onClick: () => {
        void stop();
      }, children: t("stop") }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "primary", disabled: !canStart, onClick: () => {
        void start();
      }, children: busy ? busyStatus : t("start") }),
      state.phase === "stopped" && state.info !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "outline", onClick: () => {
        if (chosenRefineProvider === "") openSpeechSetup("refine");
        else void view.refine(void 0, chosenRefineProvider);
      }, children: t("refineButton") })
    ] }),
    state.phase === "stopped" && state.info !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.muted, children: t("refineHint") }),
    recording && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: meeting_default.live, children: [
      ["mic", "others"].filter((source) => state.info?.sources[source]).map((source) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: meeting_default.channel, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: meeting_default.channelName, children: t(source) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: meeting_default.muted, children: [
          t("uplink"),
          ": ",
          t(uplinkKey(state.uplinks[source]))
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("meter", { className: meeting_default.meter, min: 0, max: 1, value: levels[source] ?? 0, "aria-label": t("level") })
      ] }, source)),
      state.partials.map((partial2) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { className: meeting_default.partialLine, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: meeting_default.speaker, children: speakerLabel(partial2.speaker, t) }),
        " ",
        partial2.text
      ] }, partial2.source)),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.muted, children: t("hint") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "outline", size: "sm", disabled: busy || recording, onClick: () => openSpeechSetup(), children: t("speechManageKeys") }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RecordingsSection, { view, phase: state.phase, t }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      VoiceEnrollSection,
      {
        view,
        browser,
        providerId: environment?.voiceprintProviderId,
        micDevice,
        status: voiceprints,
        defaultLanguage: chosenLanguage === "zh" ? "zh" : "en",
        disabled: busy || recording,
        onEnrolled: (sample) => setVoiceprints((previous) => ({ ...previous ?? { legacy: false, zh: false, en: false }, [sample]: true })),
        onBusy: setVoiceBusy,
        t
      }
    )
  ] });
}
var pad2 = (value) => String(value).padStart(2, "0");
function formatDuration(ms) {
  const total = Math.round(ms / 1e3);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total % 3600 / 60);
  const seconds = pad2(total % 60);
  return hours > 0 ? `${String(hours)}:${pad2(minutes)}:${seconds}` : `${String(minutes)}:${seconds}`;
}
function RecordingsSection({ view, phase, t }) {
  const [recordings, setRecordings] = (0, import_react4.useState)(void 0);
  const [notice, setNotice] = (0, import_react4.useState)(void 0);
  const reload = phase === "stopped" || phase === "idle" || phase === "failed";
  (0, import_react4.useEffect)(() => {
    if (!reload) return void 0;
    let cancelled = false;
    void view.recordings().then((list) => {
      if (!cancelled) setRecordings(list);
    }, () => {
    });
    return () => {
      cancelled = true;
    };
  }, [reload, view]);
  if (recordings === void 0) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("details", { className: meeting_default.keys, open: recordings.length > 0, children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("summary", { className: meeting_default.legend, children: t("recordings") }),
    recordings.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.muted, children: t("recordingsEmpty") }),
    recordings.map((recording) => {
      const when = new Date(recording.startedAt);
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: meeting_default.keyRow, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: meeting_default.channelName, children: [
          t("recordingWhen", { m: String(when.getMonth() + 1), d: String(when.getDate()), HH: pad2(when.getHours()), mm: pad2(when.getMinutes()) }),
          " \xB7 ",
          formatDuration(recording.durationMs),
          " \xB7 ",
          (recording.bytes / 1e6).toFixed(1),
          " MB"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "outline", size: "sm", onClick: () => {
          setNotice(void 0);
          void saveRecording(view.recordingUrl(recording.meetingId)).catch((error51) => {
            setNotice(t("recordingFailed", { message: error51 instanceof Error ? error51.message : String(error51) }));
          });
        }, children: t("recordingDownload") })
      ] }, recording.meetingId);
    }),
    notice !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.muted, role: "alert", children: notice })
  ] });
}
function pcm16ToBase64(frames) {
  const total = frames.reduce((sum, frame) => sum + frame.byteLength, 0);
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const frame of frames) {
    bytes.set(new Uint8Array(frame), offset);
    offset += frame.byteLength;
  }
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function VoiceEnrollSection({ view, browser, providerId, micDevice, status, defaultLanguage, disabled, onEnrolled, onBusy, t }) {
  const [recording, setRecording] = (0, import_react4.useState)(false);
  const [saving, setSaving] = (0, import_react4.useState)(false);
  const [language, setLanguage] = (0, import_react4.useState)();
  const [drafts, setDrafts] = (0, import_react4.useState)({});
  const [elapsed, setElapsed] = (0, import_react4.useState)(0);
  const [notice, setNotice] = (0, import_react4.useState)();
  const active = (0, import_react4.useRef)(void 0);
  const voiceLanguageId = (0, import_react4.useId)();
  const selected = language ?? defaultLanguage;
  const draft = drafts[selected];
  const enrolled = status?.[selected] === true;
  const count = Number(status?.zh === true) + Number(status?.en === true);
  (0, import_react4.useEffect)(() => () => {
    const run = active.current;
    active.current = void 0;
    run?.stop?.();
    run?.finish();
    if (run) onBusy(false);
  }, [onBusy]);
  async function record2() {
    if (active.current || saving || disabled || providerId === void 0) return;
    setNotice(void 0);
    let media;
    try {
      media = browser();
    } catch (error51) {
      setNotice({ language: selected, text: t("enrollFailed", { message: captureMessage(t, error51) }) });
      return;
    }
    setLanguage(selected);
    setDrafts((previous) => ({ ...previous, [selected]: void 0 }));
    setRecording(true);
    onBusy(true);
    setElapsed(0);
    const chunks = [];
    let resolve;
    const promise2 = new Promise((finish) => {
      resolve = finish;
    });
    const run = { finish: resolve };
    active.current = run;
    let captureError;
    try {
      const running = await startCapture(media, { kind: "microphone", ...micDevice === "" ? {} : { deviceId: micDevice } }, (frame) => {
        if (active.current !== run || chunks.length >= ENROLL_FRAME_COUNT) return;
        chunks.push(frame);
        if (chunks.length % FRAMES_PER_SECOND === 0) setElapsed(chunks.length / FRAMES_PER_SECOND);
        if (chunks.length === ENROLL_FRAME_COUNT) resolve();
      }, (error51) => {
        captureError = error51;
        resolve();
      });
      if (active.current !== run) {
        running.stop();
        return;
      }
      run.stop = () => running.stop();
      await promise2;
      if (active.current !== run) return;
      if (chunks.length === ENROLL_FRAME_COUNT) setDrafts((previous) => ({ ...previous, [selected]: chunks }));
      else setNotice({ language: selected, text: captureError === void 0 ? t("captureEnded", { source: t("mic") }) : t("enrollFailed", { message: captureMessage(t, captureError) }) });
    } catch (error51) {
      if (active.current === run) setNotice({ language: selected, text: t("enrollFailed", { message: captureMessage(t, error51) }) });
    } finally {
      if (active.current === run) {
        active.current = void 0;
        run.stop?.();
        setRecording(false);
        onBusy(false);
      }
    }
  }
  function cancel() {
    const run = active.current;
    if (!run) return;
    active.current = void 0;
    run.stop?.();
    run.finish();
    setRecording(false);
    onBusy(false);
  }
  async function save() {
    if (!draft || saving || disabled || providerId === void 0) return;
    setNotice(void 0);
    setSaving(true);
    onBusy(true);
    try {
      await view.enrollVoice(providerId, pcm16ToBase64(draft), selected);
      setDrafts((previous) => ({ ...previous, [selected]: void 0 }));
      onEnrolled(selected);
      setNotice({ language: selected, text: t(enrolled ? "enrollReplaced" : "enrollDone") });
    } catch (error51) {
      setNotice({ language: selected, text: t("enrollFailed", { message: captureMessage(t, error51) }) });
    } finally {
      setSaving(false);
      onBusy(false);
    }
  }
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("details", { className: meeting_default.keys, children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("summary", { className: meeting_default.legend, children: [
      t("myVoiceprint"),
      count > 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: meeting_default.voiceCount, children: t("voiceSampleCount", { count }) })
    ] }),
    status === void 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.muted, children: t("voiceChecking") }),
    providerId === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.muted, children: t("enrollUnavailable") }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_jsx_runtime4.Fragment, { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: meeting_default.voicePanel, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.voiceHint, children: t("voiceSampleIntro") }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: meeting_default.voiceLanguages, role: "group", "aria-label": t("voiceSampleGroup"), children: ["zh", "en"].map((sample) => {
        const label = t(sample === "zh" ? "voiceSampleZh" : "voiceSampleEn");
        const statusId = `${voiceLanguageId}-${sample}`;
        return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
          "button",
          {
            type: "button",
            className: meeting_default.voiceLanguage,
            "aria-label": label,
            "aria-describedby": status === void 0 ? void 0 : statusId,
            "aria-pressed": selected === sample,
            disabled: recording || saving,
            onClick: () => setLanguage(sample),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: label }),
              status !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("small", { id: statusId, "data-recorded": status[sample], children: t(status[sample] ? "voiceSampleReady" : "voiceSampleMissing") })
            ]
          },
          sample
        );
      }) }),
      status?.legacy && count < 2 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.voiceHint, children: t("voiceLegacySample") }),
      disabled && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.voiceHint, children: t("enrollAfterMeeting") }),
      draft ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { role: "status", className: meeting_default.voiceHint, children: t(enrolled ? "enrollReadyReplace" : "enrollReady") }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.voiceHint, children: t("enrollPrompt", { seconds: String(ENROLL_SECONDS) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("blockquote", { className: meeting_default.enrollScript, lang: selected === "zh" ? "zh-CN" : "en", children: t(selected === "zh" ? "enrollScriptZh" : "enrollScriptEn") })
      ] }),
      recording && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("progress", { className: meeting_default.voiceProgress, value: elapsed, max: ENROLL_SECONDS, "aria-label": t("voiceRecordingProgress") }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: meeting_default.actions, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "outline", size: "sm", disabled: disabled || recording || saving, onClick: () => {
          void record2();
        }, children: recording ? t("enrollRecording", { seconds: String(elapsed), total: String(ENROLL_SECONDS) }) : enrolled || draft ? t("enrollAgain") : t("enrollButton") }),
        recording && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "outline", size: "sm", onClick: cancel, children: t("enrollCancel") }),
        draft && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.Button, { variant: "primary", size: "sm", disabled: disabled || saving, onClick: () => {
          void save();
        }, children: t(saving ? "enrollSaving" : "enrollSave") })
      ] }),
      notice?.language === selected && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: meeting_default.voiceHint, role: "status", children: notice.text })
    ] }) })
  ] });
}
function uplinkKey(phase) {
  if (phase === "open") return "uplinkOpen";
  if (phase === "closed") return "uplinkClosed";
  return "uplinkConnecting";
}

// packages/ui-meeting/src/client/MeetingView.tsx
var import_react6 = require("react");

// packages/meeting-controller/src/speech-turns.ts
var DEFAULT_SPEECH_MERGE_GAP_MS = 12e3;
var ORDINARY_PAUSE_MS = 8e3;
function canMergeSpeechTurn(prior, next, bounds) {
  if (!prior.speaker || prior.speaker === "unknown" || prior.speaker !== next.speaker || prior.source !== next.source) return false;
  const gap = next.startMs - prior.endMs;
  if (next.startMs < prior.startMs || gap > bounds.mergeGapMs || Math.max(prior.endMs, next.endMs) - prior.startMs > bounds.maxTurnMs || prior.text.length + next.text.length + speechTextSeparator(prior.text, next.text).length > bounds.maxTurnChars) return false;
  return gap <= ORDINARY_PAUSE_MS || continuesSentence(prior.text, next.text);
}
function continuesSentence(prior, next) {
  const left = prior.trimEnd();
  const right = next.trimStart();
  if (/[,，、:：–—-]$/u.test(left)) return true;
  if (/[.!?。！？…]["'”’）)]*$/u.test(left)) return false;
  return /^[\p{Ll}\p{Script=Han}]/u.test(right) || /^(?:and|or|but|because|which|that)\b/iu.test(right);
}
function speechTextSeparator(prior, next) {
  const left = prior.trimEnd();
  const right = next.trimStart();
  if (!left || !right || /^[,.;:!?%，。！？；：、）》】」』]/u.test(right) || /[([{（《【「『]$/u.test(left)) return "";
  const cjkEnd = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}，。！？；：、）》】」』]$/u;
  const cjkStart = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
  return cjkEnd.test(left) && cjkStart.test(right) ? "" : " ";
}
function joinSpeechText(prior, next) {
  return prior.trimEnd() + speechTextSeparator(prior, next) + next.trimStart();
}

// packages/ui-meeting/src/client/meeting-turn-model.ts
var displayBounds = { mergeGapMs: DEFAULT_SPEECH_MERGE_GAP_MS, maxTurnMs: 6e4, maxTurnChars: 1600 };
function startGroup(segment) {
  return { segments: [segment], endMs: segment.endMs, text: segment.text };
}
function extendGroup(group, segment) {
  const first = group.segments[0];
  if (!canMergeSpeechTurn({ ...first, endMs: group.endMs, text: group.text }, segment, displayBounds)) return void 0;
  return {
    segments: [...group.segments, segment],
    endMs: Math.max(group.endMs, segment.endMs),
    text: joinSpeechText(group.text, segment.text)
  };
}
function orderedMeetingSegments(segments) {
  return [...segments].sort((left, right) => left.startMs - right.startMs || left.seq - right.seq);
}
function meetingTurnItems(snapshot) {
  return snapshot.meetings.flatMap((meeting) => orderedMeetingSegments(meeting.segments).map((segment) => ({
    kind: "human",
    id: `${meeting.meetingId}:${segment.seq}`,
    meetingId: meeting.meetingId,
    createdAt: meeting.startedAt + segment.startMs,
    group: startGroup(segment)
  }))).sort((left, right) => left.createdAt - right.createdAt || left.group.segments[0].seq - right.group.segments[0].seq);
}
function assistTimeline(snapshot, records) {
  const meetingIds = new Set(snapshot.meetings.map((meeting) => meeting.meetingId));
  const ordered = [...meetingTurnItems(snapshot), ...records.filter((record2) => meetingIds.has(record2.meetingId))].sort((left, right) => left.createdAt - right.createdAt);
  const timeline = [];
  for (const item of ordered) {
    const prior = timeline.at(-1);
    if (item.kind === "human" && prior?.kind === "human" && prior.meetingId === item.meetingId) {
      const group = extendGroup(prior.group, item.group.segments[0]);
      if (group) {
        timeline[timeline.length - 1] = { ...prior, group };
        continue;
      }
    }
    timeline.push(item);
  }
  return timeline;
}
function transcriptRows(segments) {
  const groups = [];
  for (const segment of orderedMeetingSegments(segments)) {
    const prior = groups.at(-1);
    const extended = prior && extendGroup(prior, segment);
    if (extended) groups[groups.length - 1] = extended;
    else groups.push(startGroup(segment));
  }
  return groups.map(({ segments: segments2, endMs, text }) => {
    const first = segments2[0];
    return { key: String(first.seq), speaker: first.speaker, startMs: first.startMs, endMs, text, parts: segments2.map(transcriptPart) };
  });
}
function transcriptPart(segment) {
  return { key: String(segment.seq), startMs: segment.startMs, endMs: segment.endMs, text: segment.text };
}
function playbackTimeline(segments) {
  return orderedMeetingSegments(segments).map(transcriptPart);
}
function sentenceIndexAt(timeline, ms) {
  let low = 0;
  let high = timeline.length;
  while (low < high) {
    const middle = low + high >>> 1;
    if (timeline[middle].startMs <= ms) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

// packages/ui-meeting/src/client/MeetingPlayer.tsx
var import_react5 = require("react");
var import_jsx_runtime5 = require("react/jsx-runtime");
var SPEEDS = [1, 1.25, 1.5, 2];
var positionOf = (audio) => (audio?.currentTime ?? 0) * 1e3;
function useMeetingPlayer(meetings, source, reloadKey) {
  const audio = (0, import_react5.useRef)(null);
  const [recordings, setRecordings] = (0, import_react5.useState)([]);
  const [chosen, setChosen] = (0, import_react5.useState)(void 0);
  const [activeKey, setActiveKey] = (0, import_react5.useState)(void 0);
  const [playing, setPlaying] = (0, import_react5.useState)(false);
  const [oneByOne, setOneByOne] = (0, import_react5.useState)(false);
  const [error51, setError] = (0, import_react5.useState)(void 0);
  const pendingStart = (0, import_react5.useRef)(void 0);
  const stopAt = (0, import_react5.useRef)(void 0);
  (0, import_react5.useEffect)(() => {
    if (source === void 0) return;
    let cancelled = false;
    void source.list().then(
      (list) => {
        if (!cancelled) setRecordings(list);
      },
      (failure) => {
        if (!cancelled) setError(failure instanceof Error ? failure.message : String(failure));
      }
    );
    return () => {
      cancelled = true;
    };
  }, [source, reloadKey]);
  const meetingId = chosen !== void 0 && recordings.some((recording) => recording.meetingId === chosen) ? chosen : recordings.at(-1)?.meetingId;
  const segments = meetings.find((meeting) => meeting.meetingId === meetingId)?.segments;
  const timeline = (0, import_react5.useMemo)(() => playbackTimeline(segments ?? []), [segments]);
  const src = meetingId === void 0 ? void 0 : source?.url(meetingId);
  const sync = (0, import_react5.useCallback)(() => {
    const ms = positionOf(audio.current);
    setActiveKey(timeline[sentenceIndexAt(timeline, ms)]?.key);
    if (stopAt.current !== void 0 && ms >= stopAt.current) {
      stopAt.current = void 0;
      audio.current?.pause();
    }
  }, [timeline]);
  (0, import_react5.useEffect)(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      sync();
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [playing, sync]);
  const start = (0, import_react5.useCallback)((element) => {
    void element.play().catch((failure) => {
      setError(failure instanceof Error ? failure.message : String(failure));
    });
  }, []);
  const stopFor = (0, import_react5.useCallback)((sentence) => {
    stopAt.current = oneByOne ? sentence?.endMs : void 0;
  }, [oneByOne]);
  const playFrom = (0, import_react5.useCallback)((target, ms) => {
    const element = audio.current;
    if (element === null) return;
    setError(void 0);
    if (target !== meetingId) {
      const next = playbackTimeline(meetings.find((meeting) => meeting.meetingId === target)?.segments ?? []);
      stopFor(next[sentenceIndexAt(next, ms)]);
      pendingStart.current = ms;
      setChosen(target);
      return;
    }
    stopFor(timeline[sentenceIndexAt(timeline, ms)]);
    if (element.readyState === 0) {
      pendingStart.current = ms;
      start(element);
      return;
    }
    element.currentTime = ms / 1e3;
    start(element);
    sync();
  }, [meetingId, meetings, start, stopFor, sync, timeline]);
  const step = (0, import_react5.useCallback)((direction) => {
    if (meetingId === void 0) return;
    const index = sentenceIndexAt(timeline, positionOf(audio.current));
    const target = timeline[Math.max(0, index + direction)];
    if (target !== void 0) playFrom(meetingId, target.startMs);
  }, [meetingId, playFrom, timeline]);
  const toggle = (0, import_react5.useCallback)(() => {
    const element = audio.current;
    if (element === null) return;
    if (!element.paused) {
      element.pause();
      return;
    }
    setError(void 0);
    const ms = positionOf(element);
    const index = sentenceIndexAt(timeline, ms);
    const current = timeline[index];
    if (oneByOne && (current === void 0 || ms >= current.endMs - 50)) {
      step(1);
      return;
    }
    stopFor(current);
    start(element);
  }, [oneByOne, start, step, stopFor, timeline]);
  const audioEvents = (0, import_react5.useMemo)(() => ({
    onLoadedMetadata: () => {
      const element = audio.current;
      const ms = pendingStart.current;
      if (element === null || ms === void 0) return;
      pendingStart.current = void 0;
      element.currentTime = ms / 1e3;
      start(element);
    },
    onPlay: () => {
      setPlaying(true);
    },
    onPause: () => {
      setPlaying(false);
      sync();
    },
    onSeeked: sync,
    onError: () => {
      setPlaying(false);
      setError(audio.current?.error?.message || `code ${String(audio.current?.error?.code ?? 0)}`);
    }
  }), [start, sync]);
  const choose = (0, import_react5.useCallback)((target) => {
    pendingStart.current = void 0;
    stopAt.current = void 0;
    setActiveKey(void 0);
    setError(void 0);
    setChosen(target);
  }, []);
  const canPlay = (0, import_react5.useCallback)((target) => recordings.some((recording) => recording.meetingId === target), [recordings]);
  return { audio, recordings, meetingId, src, activeKey, playing, oneByOne, error: error51, setOneByOne, choose, canPlay, playFrom, step, toggle, audioEvents };
}
var pad = (value) => String(value).padStart(2, "0");
function clock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1e3));
  const hours = Math.floor(seconds / 3600);
  const body = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  return hours > 0 ? `${String(hours)}:${body}` : body;
}
function Glyph({ d }) {
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("svg", { width: "14", height: "14", viewBox: "0 0 14 14", fill: "currentColor", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d }) });
}
function MeetingPlayerBar({ player, t }) {
  const { audio, recordings, meetingId, src } = player;
  const [positionMs, setPositionMs] = (0, import_react5.useState)(0);
  const [speed, setSpeed] = (0, import_react5.useState)(1);
  const durationMs = recordings.find((recording) => recording.meetingId === meetingId)?.durationMs ?? 0;
  (0, import_react5.useEffect)(() => {
    if (audio.current !== null) audio.current.playbackRate = speed;
  }, [audio, speed, src]);
  if (src === void 0) return null;
  const update = () => {
    setPositionMs((audio.current?.currentTime ?? 0) * 1e3);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: meeting_default.player, role: "group", "aria-label": t("recordings"), children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
      "audio",
      {
        ref: audio,
        src,
        preload: "metadata",
        ...player.audioEvents,
        onTimeUpdate: () => {
          update();
          player.audioEvents.onSeeked();
        },
        onSeeked: () => {
          update();
          player.audioEvents.onSeeked();
        },
        onLoadedMetadata: () => {
          update();
          player.audioEvents.onLoadedMetadata();
        }
      }
    ),
    recordings.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("select", { className: meeting_default.playerRecording, "aria-label": t("playerRecording"), title: t("playerRecording"), value: meetingId, onChange: (event) => {
      const id = event.target.value;
      setPositionMs(0);
      player.choose(id);
      audio.current?.closest("[data-meeting-view]")?.querySelector(`[data-meeting-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "start" });
    }, children: recordings.map((recording, index) => {
      const when = new Date(recording.startedAt);
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("option", { value: recording.meetingId, children: [
        t("playerPart", { n: String(index + 1) }),
        " \xB7 ",
        t("recordingWhen", { m: String(when.getMonth() + 1), d: String(when.getDate()), HH: pad(when.getHours()), mm: pad(when.getMinutes()) }),
        " \xB7 ",
        clock(recording.durationMs)
      ] }, recording.meetingId);
    }) }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: meeting_default.playerButton, "aria-label": t("playerPrevious"), title: t("playerPrevious"), onClick: () => {
      player.step(-1);
    }, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Glyph, { d: "M2 2h2v10H2zM12 2v10L5 7z" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: `${meeting_default.playerButton} ${meeting_default.playerPrimary}`, "aria-label": t(player.playing ? "playerPause" : "playerPlay"), title: t(player.playing ? "playerPause" : "playerPlay"), onClick: player.toggle, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Glyph, { d: player.playing ? "M3 2h3v10H3zM8 2h3v10H8z" : "M3 1.5v11L12 7z" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: meeting_default.playerButton, "aria-label": t("playerNext"), title: t("playerNext"), onClick: () => {
      player.step(1);
    }, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Glyph, { d: "M10 2h2v10h-2zM2 2v10l7-5z" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
      "input",
      {
        type: "range",
        className: meeting_default.playerSeek,
        "aria-label": t("playerSeek"),
        min: 0,
        max: durationMs,
        step: 1e3,
        value: Math.min(positionMs, durationMs),
        onChange: (event) => {
          if (audio.current !== null) audio.current.currentTime = Number(event.target.value) / 1e3;
          setPositionMs(Number(event.target.value));
        }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: meeting_default.playerTime, children: [
      clock(positionMs),
      " / ",
      clock(durationMs)
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("select", { className: meeting_default.playerSelect, "aria-label": t("playerSpeed"), value: speed, onChange: (event) => {
      setSpeed(Number(event.target.value));
    }, children: SPEEDS.map((value) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("option", { value, children: [
      value,
      "\xD7"
    ] }, value)) }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { className: meeting_default.playerToggle, title: t("playerSentenceHint"), children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("input", { type: "checkbox", checked: player.oneByOne, onChange: (event) => {
        player.setOneByOne(event.target.checked);
      } }),
      t("playerSentence")
    ] }),
    player.error !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: meeting_default.playerError, role: "alert", children: t("playerFailed", { message: player.error }) })
  ] });
}

// packages/ui-meeting/src/client/speaker-color.ts
var palette = [meeting_default.speaker1, meeting_default.speaker2, meeting_default.speaker3, meeting_default.speaker4];
function speakerColorClass(speaker) {
  if (speaker === "me") return meeting_default.speakerMe;
  const number4 = Number.parseInt(speaker.replace(/^S/u, ""), 10);
  const index = Number.isFinite(number4) && number4 > 0 ? number4 - 1 : 0;
  return palette[index % palette.length];
}

// packages/ui-meeting/src/client/MeetingView.tsx
var import_jsx_runtime6 = require("react/jsx-runtime");
var pad3 = (value) => String(value).padStart(2, "0");
function formatClock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1e3));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours > 0 ? `${String(hours)}:${pad3(minutes)}:${pad3(seconds % 60)}` : `${String(minutes)}:${pad3(seconds % 60)}`;
}
function saveTranscript(rows, startedAt, t) {
  const when = new Date(startedAt);
  const date5 = `${when.getFullYear()}-${pad3(when.getMonth() + 1)}-${pad3(when.getDate())}`;
  const time3 = `${pad3(when.getHours())}${pad3(when.getMinutes())}${pad3(when.getSeconds())}`;
  const lines = rows.filter((row) => row.text.trim()).map((row) => `[${formatClock(row.startMs)}] ${speakerLabel(row.speaker, t)}  ${row.text.trim()}`);
  const url2 = URL.createObjectURL(new Blob([lines.join("\n\n"), "\n"], { type: "text/plain;charset=utf-8" }));
  try {
    requestDownload(url2, `meeting-${date5}-${time3}-transcript.txt`);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url2), 3e4);
  }
}
function MeetingView2({ useTranscript, useMeetingState, onRefine, recordings, t }) {
  const snapshot = useTranscript((value) => value);
  const live = useMeetingState((value) => value);
  const end = (0, import_react6.useRef)(null);
  const lastCount = snapshot.meetings.reduce((sum, meeting) => sum + meeting.segments.length, 0);
  (0, import_react6.useEffect)(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lastCount, live.partials]);
  const stopped = snapshot.meetings.filter((meeting) => meeting.stoppedAt !== void 0).length;
  const player = useMeetingPlayer(snapshot.meetings, recordings, `${String(stopped)}:${live.phase}`);
  const view = (0, import_react6.useRef)(null);
  (0, import_react6.useEffect)(() => {
    if (player.activeKey !== void 0) view.current?.querySelector('[data-playing="true"]')?.scrollIntoView({ block: "nearest" });
  }, [player.activeKey]);
  if (snapshot.meetings.length === 0 && live.info === void 0) {
    return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: meeting_default.emptyView, "data-meeting-view": true, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { children: t("noTranscript") }) });
  }
  const activeId = live.phase === "recording" ? live.info?.id : void 0;
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { ref: view, className: meeting_default.view, "data-meeting-view": true, children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(MeetingPlayerBar, { player, t }),
    snapshot.meetings.map((meeting) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      MeetingBlock,
      {
        meeting,
        live: meeting.meetingId === activeId,
        player,
        t,
        ...recordings === void 0 ? {} : { recordings },
        ...onRefine === void 0 ? {} : { onRefine },
        children: meeting.meetingId === activeId && live.partials.map((partial2) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { className: meeting_default.rowPartial, children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: [meeting_default.speaker, speakerColorClass(partial2.speaker)].join(" "), children: speakerLabel(partial2.speaker, t) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.text, children: partial2.text })
        ] }, partial2.source))
      },
      meeting.meetingId
    )),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { ref: end })
  ] });
}
function MeetingBlock({ meeting, live, player, children, onRefine, recordings, t }) {
  const rows = (0, import_react6.useMemo)(() => transcriptRows(meeting.segments), [meeting.segments]);
  const playable = player.canPlay(meeting.meetingId);
  const activeKey = player.meetingId === meeting.meetingId ? player.activeKey : void 0;
  const hasTranscript = rows.some((row) => row.text.trim());
  const recordingUrl = playable ? recordings?.downloadUrl(meeting.meetingId) : void 0;
  const [downloadError, setDownloadError] = (0, import_react6.useState)();
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: meeting_default.meeting, "data-meeting-id": meeting.meetingId, children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("header", { className: meeting_default.meetingHeader, children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: meeting_default.meetingDetails, children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: live ? meeting_default.recordingDot : meeting_default.idleDot, "aria-hidden": "true" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: meeting.providerLabel }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.muted, children: t("durationLabel", { time: new Date(meeting.startedAt).toLocaleTimeString() }) }),
        meeting.stoppedAt !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.muted, children: t("stopped") }),
        playable && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: meeting_default.playMeeting, onClick: () => {
          if (player.meetingId === meeting.meetingId && player.playing) player.toggle();
          else player.playFrom(meeting.meetingId, 0);
        }, children: t(player.meetingId === meeting.meetingId && player.playing ? "playerPause" : "playerPlayRecording") }),
        meeting.error !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.error, children: meeting.error }),
        meeting.refinement?.state === "running" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.muted, role: "status", children: t("refineRunning", { provider: meeting.refinement.providerLabel }) }),
        meeting.refinement?.state === "done" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.muted, children: meeting.refinement.upToMs === void 0 ? t("refineDone", { provider: meeting.refinement.providerLabel }) : t("refineUpTo", { provider: meeting.refinement.providerLabel, time: formatClock(meeting.refinement.upToMs) }) }),
        meeting.stoppedAt !== void 0 && meeting.refinement?.state !== "running" && onRefine !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: meeting_default.muted, onClick: () => {
          onRefine(meeting.meetingId);
        }, children: t("refineButton") }),
        meeting.refinement?.state === "failed" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.error, children: t("refineFailed", { message: meeting.refinement.error ?? "" }) }),
        meeting.correction?.upToMs !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.muted, children: t("correctedUpTo", { time: formatClock(meeting.correction.upToMs) }) }),
        meeting.correction?.state === "failed" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.error, children: t("correctFailed", { message: meeting.correction.error ?? "" }) })
      ] }),
      (hasTranscript || recordingUrl !== void 0) && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: meeting_default.meetingDownloads, children: [
        recordingUrl !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: meeting_default.playMeeting, onClick: () => {
          setDownloadError(void 0);
          void saveRecording(recordingUrl).catch((error51) => {
            setDownloadError(error51 instanceof Error ? error51.message : String(error51));
          });
        }, children: t("downloadRecording") }),
        hasTranscript && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: meeting_default.playMeeting, onClick: () => {
          saveTranscript(rows, meeting.startedAt, t);
        }, children: t("downloadTranscript") })
      ] }),
      downloadError !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: meeting_default.playerError, role: "alert", children: t("recordingFailed", { message: downloadError }) })
    ] }),
    rows.map((row) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { className: row.speaker === "me" ? meeting_default.rowMe : meeting_default.row, "data-active": row.parts.some((part) => part.key === activeKey), children: [
      playable ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: meeting_default.clockButton, "aria-label": t("playerPlayFrom", { time: formatClock(row.startMs) }), onClick: () => {
        player.playFrom(meeting.meetingId, row.startMs);
      }, children: formatClock(row.startMs) }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.clock, children: formatClock(row.startMs) }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: [meeting_default.speaker, speakerColorClass(row.speaker)].join(" "), children: speakerLabel(row.speaker, t) }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: meeting_default.text, children: row.parts.map((part, index) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_react6.Fragment, { children: [
        index > 0 && speechTextSeparator(row.parts[index - 1]?.text ?? "", part.text),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          "span",
          {
            className: [playable ? meeting_default.sentence : void 0, part.key === activeKey ? meeting_default.sentenceActive : void 0].filter((value) => value !== void 0).join(" ") || void 0,
            "data-playing": part.key === activeKey,
            onClick: playable ? () => {
              if (window.getSelection()?.isCollapsed !== false) player.playFrom(meeting.meetingId, part.startMs);
            } : void 0,
            children: part.text.trim()
          }
        )
      ] }, part.key)) })
    ] }, row.key)),
    children
  ] });
}

// packages/ui-meeting/src/client/AssistView.tsx
var import_react10 = require("react");

// packages/ui-meeting/src/client/AssistModelSelect.tsx
var import_react8 = require("react");

// packages/meeting-controller/src/assistant-data.ts
var INSTANT_FLASH_MODEL = "deepseek-flash";
var INSTANT_FLASH_LABEL = "DeepSeek-V4.1-Flash";

// packages/ui-meeting/src/client/AssistDropdown.tsx
var import_react7 = require("react");
var import_dsh_client_ui_primitives4 = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/ui-meeting/src/client/assist.module.css
var css2 = '.lHdAja_view {\n  color: var(--dsw-alias-label-primary);\n  padding: 20px;\n  font-size: 14px;\n}\n\n.lHdAja_toolbar {\n  border-bottom: .5px solid var(--dsw-alias-border-l2);\n  flex-wrap: wrap;\n  justify-content: space-between;\n  align-items: center;\n  gap: 12px;\n  padding-bottom: 16px;\n  display: flex;\n}\n\n.lHdAja_controls {\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-alias-bg-module-platform);\n  border-radius: 12px;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 2px;\n  margin-left: auto;\n  padding: 3px;\n  display: flex;\n}\n\n.lHdAja_choice {\n  max-width: 220px;\n  min-height: 30px;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  cursor: pointer;\n  background: none;\n  border: 0;\n  border-radius: 8px;\n  align-items: center;\n  gap: 6px;\n  padding: 5px 8px;\n  font-size: 11px;\n  display: inline-flex;\n}\n\n.lHdAja_choice:hover, .lHdAja_choice[aria-expanded="true"] {\n  background: var(--dsw-alias-bg-base);\n}\n\n.lHdAja_choice:focus-visible {\n  outline: 2px solid var(--dsw-alias-link);\n  outline-offset: 1px;\n}\n\n.lHdAja_choice:disabled {\n  opacity: .5;\n  cursor: wait;\n}\n\n.lHdAja_choiceLabel {\n  color: var(--dsw-alias-label-secondary);\n  white-space: nowrap;\n}\n\n.lHdAja_choiceValue {\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-weight: 500;\n  overflow: hidden;\n}\n\n.lHdAja_chevron {\n  border-bottom: 1.5px solid;\n  border-right: 1.5px solid;\n  flex: none;\n  width: 5px;\n  height: 5px;\n  margin: -3px 2px 0 1px;\n  transform: rotate(45deg);\n}\n\n.lHdAja_controls > span + span {\n  border-left: 1px solid var(--dsw-alias-border-l2);\n  padding-left: 2px;\n}\n\n.lHdAja_toolbar [role="status"], .lHdAja_empty {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.lHdAja_textTest {\n  color: var(--dsw-alias-label-secondary);\n  margin: 8px 0;\n  font-size: 12px;\n}\n\n.lHdAja_textTest textarea {\n  box-sizing: border-box;\n  width: 100%;\n  min-height: 64px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  border: 1px solid var(--dsw-alias-border-l2);\n  font: inherit;\n  border-radius: 8px;\n  margin: 8px 0;\n  padding: 8px;\n  display: block;\n}\n\n.lHdAja_textTest button {\n  border: 1px solid var(--dsw-alias-border-l2);\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  font: inherit;\n  cursor: pointer;\n  border-radius: 6px;\n  padding: 6px 10px;\n}\n\n.lHdAja_timeline {\n  flex-direction: column;\n  gap: 24px;\n  max-width: 960px;\n  margin: 0 auto;\n  padding: 24px 0;\n  display: flex;\n}\n\n.lHdAja_human, .lHdAja_ai {\n  box-sizing: border-box;\n  min-width: 0;\n  max-width: min(85%, 680px);\n}\n\n.lHdAja_human {\n  background: var(--dsw-alias-bg-base);\n  align-self: flex-start;\n}\n\n.lHdAja_ai {\n  align-self: flex-end;\n}\n\n.lHdAja_human header, .lHdAja_ai header {\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  display: flex;\n}\n\n.lHdAja_human time, .lHdAja_ai time, .lHdAja_ai small {\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n}\n\n.lHdAja_human p, .lHdAja_aiBody {\n  background: var(--dsw-alias-bg-module-platform);\n  border: .5px solid var(--dsw-alias-border-l2);\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  border-radius: 16px;\n  margin: 6px 0 0;\n  padding: 14px 18px;\n  line-height: 1.75;\n}\n\n.lHdAja_human p {\n  color: var(--dsw-alias-label-primary);\n  background: color-mix(in srgb, var(--meeting-speaker-color) 14%, var(--dsw-alias-bg-base));\n  border-color: color-mix(in srgb, var(--meeting-speaker-color) 35%, var(--dsw-alias-bg-base));\n  border-inline-start: 3px solid var(--meeting-speaker-color);\n  border-start-start-radius: 4px;\n}\n\n.lHdAja_ai {\n  max-width: min(95%, 860px);\n}\n\n.lHdAja_aiBody {\n  white-space: normal;\n  border-top-right-radius: 4px;\n}\n\n.lHdAja_aiBody pre {\n  max-width: 100%;\n  overflow-x: auto;\n}\n\n.lHdAja_ai header {\n  justify-content: flex-end;\n}\n\n.lHdAja_ai small {\n  text-align: right;\n  margin-top: 6px;\n  display: block;\n}\n\n.lHdAja_human header, .lHdAja_ai header {\n  padding: 0 4px;\n}\n\n@media (width <= 600px) {\n  .lHdAja_view {\n    padding: 12px;\n  }\n\n  .lHdAja_human, .lHdAja_ai {\n    max-width: 95%;\n  }\n}\n';
if (typeof document !== "undefined") {
  const tag = document.createElement("style");
  tag.dataset.plugin = "dsh-meeting-mode";
  tag.textContent = css2;
  document.head.appendChild(tag);
}
var assist_default = { "ai": "lHdAja_ai", "aiBody": "lHdAja_aiBody", "chevron": "lHdAja_chevron", "choice": "lHdAja_choice", "choiceLabel": "lHdAja_choiceLabel", "choiceValue": "lHdAja_choiceValue", "controls": "lHdAja_controls", "empty": "lHdAja_empty", "human": "lHdAja_human", "textTest": "lHdAja_textTest", "timeline": "lHdAja_timeline", "toolbar": "lHdAja_toolbar", "view": "lHdAja_view" };

// packages/ui-meeting/src/client/AssistDropdown.tsx
var import_jsx_runtime7 = require("react/jsx-runtime");
function AssistDropdown({ label, value, selectedId, items, onSelect, disabled = false }) {
  const [open, setOpen] = (0, import_react7.useState)(false);
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
    import_dsh_client_ui_primitives4.Menu,
    {
      open,
      portal: true,
      side: "bottom",
      compact: true,
      items,
      selectedId,
      onClose: () => {
        setOpen(false);
      },
      onSelect: (id) => {
        setOpen(false);
        onSelect(id);
      },
      anchor: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
        "button",
        {
          type: "button",
          className: assist_default.choice,
          "aria-label": label,
          "aria-expanded": open,
          disabled,
          onClick: () => {
            setOpen((value2) => !value2);
          },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: assist_default.choiceLabel, children: label }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: assist_default.choiceValue, children: value }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { "aria-hidden": "true", className: assist_default.chevron })
          ]
        }
      )
    }
  );
}

// packages/ui-meeting/src/client/AssistModelSelect.tsx
var import_jsx_runtime8 = require("react/jsx-runtime");
function AssistModelSelect({ assistant, catalog, select, t }) {
  const [busy, setBusy] = (0, import_react8.useState)(false);
  const choices = catalog?.groups.flatMap((group) => group.models.map((model) => ({
    key: JSON.stringify([group.id, model.id]),
    group,
    model
  }))) ?? [];
  const selected = assistant.model ?? assistant.defaultModel;
  const current = choices.find((choice) => choice.group.id === selected?.provider && choice.model.id === selected.model);
  const defaultChoice = choices.find((choice) => choice.group.id === assistant.defaultModel?.provider && choice.model.id === assistant.defaultModel.model);
  const defaultModelId = assistant.defaultModel?.model;
  const builtInDefault = assistant.mode === "instant" ? INSTANT_FLASH_LABEL : t("assistModelChat");
  const defaultLabel = defaultChoice?.model.name ?? (defaultModelId === INSTANT_FLASH_MODEL ? INSTANT_FLASH_LABEL : defaultModelId) ?? builtInDefault;
  const reasoning = current?.model.reasoning;
  const modelItems = [{ id: "", label: t("assistModelDefault", { model: defaultLabel }) }];
  for (const group of catalog?.groups ?? []) {
    modelItems.push({ type: "label", id: `${group.id}-label`, text: group.name });
    for (const model of group.models) modelItems.push({ id: JSON.stringify([group.id, model.id]), label: model.name });
  }
  if (assistant.model && !current) modelItems.push({
    id: JSON.stringify([assistant.model.provider, assistant.model.model]),
    label: assistant.model.model
  });
  const modelValue = !catalog ? t("assistModelLoading") : assistant.model ? current?.model.name ?? assistant.model.model : t("assistModelDefault", { model: defaultLabel });
  const change = (selection) => {
    setBusy(true);
    void select(selection).finally(() => {
      setBusy(false);
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
      AssistDropdown,
      {
        label: t("assistModel"),
        value: modelValue,
        selectedId: assistant.model ? JSON.stringify([assistant.model.provider, assistant.model.model]) : "",
        items: modelItems,
        disabled: busy || !catalog,
        onSelect: (id) => {
          if (id === "") {
            change(null);
            return;
          }
          const choice = choices.find((item) => item.key === id);
          if (choice) change({ provider: choice.group.id, model: choice.model.id });
        }
      }
    ),
    reasoning && selected && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
      AssistDropdown,
      {
        label: t("assistReasoning"),
        value: reasoning.efforts.find((effort) => effort.id === (selected.reasoningEffort ?? reasoning.defaultEffort))?.name ?? t("assistProviderDefault"),
        selectedId: selected.reasoningEffort ?? reasoning.defaultEffort ?? "",
        disabled: busy,
        items: [
          ...!reasoning.defaultEffort ? [{ id: "", label: t("assistProviderDefault") }] : [],
          ...reasoning.efforts.map((effort) => ({ id: effort.id, label: effort.name }))
        ],
        onSelect: (id) => {
          change({
            provider: selected.provider,
            model: selected.model,
            ...id === "" ? {} : { reasoningEffort: id }
          });
        }
      }
    )
  ] });
}

// packages/ui-meeting/src/client/AssistToolbar.tsx
var import_jsx_runtime9 = require("react/jsx-runtime");
function AssistToolbar({ mode, setMode, connected, children, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("header", { className: assist_default.toolbar, children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { role: "status", children: t(connected ? "assistRunning" : "assistUnavailable") }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: assist_default.controls, children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
        AssistDropdown,
        {
          label: t("assistMode"),
          value: t(mode === "observe" ? "assistObserve" : "assistInstant"),
          selectedId: mode,
          items: [{ id: "observe", label: t("assistObserve") }, { id: "instant", label: t("assistInstant") }],
          onSelect: (id) => {
            if (id === "observe" || id === "instant") setMode(id);
          }
        }
      ),
      children
    ] })
  ] });
}

// packages/ui-meeting/src/client/AssistBubble.tsx
var import_react9 = require("react");
var import_dsh_client_ui_primitives5 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime10 = require("react/jsx-runtime");
function AssistHumanBubble({ item, t }) {
  const { speaker } = item.group.segments[0];
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("article", { className: `${assist_default.human} ${speakerColorClass(speaker)}`, "data-assist-side": "human", "data-assist-speaker": speaker === "me" ? "me" : "other", "data-assist-id": item.id, children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("header", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: speakerLabel(speaker, t) }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("time", { dateTime: new Date(item.createdAt).toISOString(), children: new Date(item.createdAt).toLocaleTimeString() })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: item.group.text })
  ] });
}
function AssistAIBubble({ item, t }) {
  const labels = (0, import_react9.useMemo)(() => ({ code: { copyLabel: t("assistCodeCopy"), copiedLabel: t("assistCodeCopied") }, footnotes: t("assistFootnotes") }), [t]);
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("article", { className: assist_default.ai, "data-assist-side": "ai", "data-assist-id": item.id, children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("header", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: t("assistAI") }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("time", { dateTime: new Date(item.createdAt).toISOString(), children: new Date(item.createdAt).toLocaleTimeString() })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: assist_default.aiBody, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(import_dsh_client_ui_primitives5.MarkdownText, { text: item.text, streaming: item.status === "pending", variant: "compact", labels }) }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("small", { children: [
      t(item.kind === "observation" ? "assistObserve" : "assistInstant"),
      " \xB7 ",
      t(`assistStatus_${item.status}`)
    ] })
  ] });
}

// packages/ui-meeting/src/client/AssistTimeline.tsx
var import_jsx_runtime11 = require("react/jsx-runtime");
function AssistTimeline({ items, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: assist_default.timeline, "data-assist-timeline": true, children: items.map((item) => item.kind === "human" ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(AssistHumanBubble, { item, t }, `human:${item.id}`) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(AssistAIBubble, { item, t }, `ai:${item.id}`)) });
}

// packages/ui-meeting/src/client/AssistView.tsx
var import_jsx_runtime12 = require("react/jsx-runtime");
function AssistView({ useTranscript, useAssistantRecords, useAssistant, live, t }) {
  (0, import_react10.useEffect)(() => live?.mount(), [live]);
  const [catalog, setCatalog] = (0, import_react10.useState)(null);
  const [catalogError, setCatalogError] = (0, import_react10.useState)(null);
  const [testText, setTestText] = (0, import_react10.useState)("");
  const [testBusy, setTestBusy] = (0, import_react10.useState)(false);
  const [testError, setTestError] = (0, import_react10.useState)(null);
  (0, import_react10.useEffect)(() => {
    if (!live) return;
    let active = true;
    void live.loadModels().then(
      (value) => {
        if (active) {
          setCatalog(value);
          setCatalogError(null);
        }
      },
      (error51) => {
        if (active) setCatalogError(String(error51));
      }
    );
    return () => {
      active = false;
    };
  }, [live]);
  const snapshot = useTranscript((value) => value);
  const records = useAssistantRecords((value) => value);
  const assistant = useAssistant((value) => value);
  const mode = assistant.mode;
  const items = (0, import_react10.useMemo)(() => assistTimeline(snapshot, records), [snapshot, records]);
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("section", { className: assist_default.view, "data-assist-view": true, children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(AssistToolbar, { mode, connected: live !== void 0, setMode: (value) => {
      void live?.setMode(value);
    }, t, children: live && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(AssistModelSelect, { assistant, catalog, select: live.selectModel, t }) }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("p", { className: assist_default.empty, children: [
      t("assistContext", { count: assistant.contextSources ?? 0 }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("br", {}),
      t("assistReplyStyle", { sentences: assistant.replyPreferences?.maxSentences ?? 4, words: assistant.replyPreferences?.maxWords ?? 65 })
    ] }),
    live?.testQuestion && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("details", { className: assist_default.textTest, children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("summary", { children: t("assistTextTest") }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("textarea", { "aria-label": t("assistTestQuestion"), value: testText, maxLength: 4e3, onChange: (event) => setTestText(event.target.value) }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("button", { type: "button", disabled: testBusy || !testText.trim(), onClick: () => {
        setTestBusy(true);
        setTestError(null);
        void live.testQuestion(testText).then(() => setTestText("")).catch((error51) => setTestError(String(error51))).finally(() => setTestBusy(false));
      }, children: t("assistTestSend") }),
      testError && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { role: "alert", children: testError })
    ] }),
    catalogError && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { role: "alert", children: catalogError }),
    assistant.error && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { role: "alert", children: assistant.error }),
    items.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: assist_default.empty, children: t("assistEmpty") }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(AssistTimeline, { items, t })
  ] });
}

// packages/ui-meeting/src/client/MeetingIcon.tsx
var import_dsh_client_ui_primitives6 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime13 = require("react/jsx-runtime");
function MeetingIcon({ size = 20, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_dsh_client_ui_primitives6.IconMicrophoneOutlineRegular, { size, className });
}

// packages/ui-meeting/src/client/VocabularyView.tsx
var import_react11 = require("react");
var import_dsh_client_ui_primitives7 = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/ui-meeting/src/client/vocabulary.module.css
var css3 = '.gl8cnq_view {\n  width: min(100%, 960px);\n  margin-inline: auto;\n  padding: 24px clamp(14px, 3vw, 32px) 36px;\n}\n\n.gl8cnq_header {\n  justify-content: space-between;\n  align-items: flex-start;\n  gap: 16px;\n  margin-bottom: 20px;\n  display: flex;\n}\n\n.gl8cnq_header button {\n  white-space: nowrap;\n  flex: none;\n}\n\n.gl8cnq_header h2 {\n  margin: 0 0 6px;\n  font-size: 18px;\n}\n\n.gl8cnq_header p, .gl8cnq_status, .gl8cnq_row p {\n  color: var(--dsw-alias-label-secondary);\n  overflow-wrap: anywhere;\n  margin: 0;\n  font-size: 13px;\n}\n\n.gl8cnq_form {\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 10px;\n  flex-wrap: wrap;\n  align-items: end;\n  gap: 12px;\n  padding: 14px;\n  display: flex;\n}\n\n.gl8cnq_form label {\n  min-width: 0;\n  color: var(--dsw-alias-label-secondary);\n  flex: 165px;\n  gap: 5px;\n  font-size: 12px;\n  display: grid;\n}\n\n.gl8cnq_form input {\n  border: 1px solid var(--dsw-alias-border-l2);\n  width: 100%;\n  min-width: 0;\n  height: 34px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  font: inherit;\n  border-radius: 6px;\n  padding: 5px 8px;\n  font-size: 14px;\n}\n\n.gl8cnq_status {\n  margin-top: 20px;\n}\n\n.gl8cnq_error {\n  overflow-wrap: anywhere;\n  color: var(--dsw-alias-label-danger, #c0392b);\n  margin: 12px 0 0;\n}\n\n.gl8cnq_terms {\n  margin: 8px 0 0;\n  padding: 0;\n  list-style: none;\n}\n\n.gl8cnq_row {\n  border-top: 1px solid var(--dsw-alias-border-l2);\n  justify-content: space-between;\n  align-items: center;\n  gap: 12px;\n  padding-block: 12px;\n  display: flex;\n}\n\n.gl8cnq_row > div:first-child {\n  min-width: 0;\n}\n\n.gl8cnq_row .gl8cnq_term {\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 4px 8px;\n  display: flex;\n}\n\n.gl8cnq_term strong {\n  color: var(--dsw-alias-label-primary);\n  font-size: 14px;\n}\n\n.gl8cnq_term span[data-confirmed="true"] {\n  color: var(--dsw-alias-state-success-primary, #2e8558);\n}\n\n.gl8cnq_actions {\n  flex: none;\n  gap: 6px;\n  display: flex;\n}\n';
if (typeof document !== "undefined") {
  const tag = document.createElement("style");
  tag.dataset.plugin = "dsh-meeting-mode";
  tag.textContent = css3;
  document.head.appendChild(tag);
}
var vocabulary_default = { "actions": "gl8cnq_actions", "error": "gl8cnq_error", "form": "gl8cnq_form", "header": "gl8cnq_header", "row": "gl8cnq_row", "status": "gl8cnq_status", "term": "gl8cnq_term", "terms": "gl8cnq_terms", "view": "gl8cnq_view" };

// packages/ui-meeting/src/client/VocabularyView.tsx
var import_jsx_runtime14 = require("react/jsx-runtime");
function VocabularyView({ vocabulary, t }) {
  const id = (0, import_react11.useId)();
  const [terms, setTerms] = (0, import_react11.useState)();
  const [term, setTerm] = (0, import_react11.useState)("");
  const [heardAs, setHeardAs] = (0, import_react11.useState)("");
  const [busy, setBusy] = (0, import_react11.useState)(true);
  const [error51, setError] = (0, import_react11.useState)();
  const update = (0, import_react11.useCallback)(async (change) => {
    setBusy(true);
    setError(void 0);
    try {
      await change?.();
      setTerms(await vocabulary.listVocabulary());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setBusy(false);
    }
  }, [vocabulary]);
  (0, import_react11.useEffect)(() => {
    void update();
  }, [update]);
  const confirmed = terms?.filter((item) => item.status === "confirmed").length ?? 0;
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: vocabulary_default.view, "data-meeting-vocabulary": true, children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("header", { className: vocabulary_default.header, children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("h2", { children: t("vocabularyHeading") }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { children: t("vocabularyHint") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives7.Button, { type: "button", variant: "outline", size: "sm", disabled: busy, onClick: () => {
        void update();
      }, children: t("vocabularyRefresh") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("form", { className: vocabulary_default.form, onSubmit: (event) => {
      event.preventDefault();
      if (busy || term.trim() === "") return;
      const aliases = heardAs.split(/[,，]/u).map((alias) => alias.trim()).filter((alias) => alias !== "");
      void update(async () => {
        await vocabulary.saveVocabularyTerm({ term: term.trim(), heardAs: aliases, status: "confirmed" });
        setTerm("");
        setHeardAs("");
      });
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { htmlFor: `${id}-term`, children: [
        t("vocabularyTerm"),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { id: `${id}-term`, value: term, maxLength: 80, disabled: busy, onChange: (event) => setTerm(event.target.value), required: true })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { htmlFor: `${id}-aliases`, children: [
        t("vocabularyHeardAs"),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { id: `${id}-aliases`, value: heardAs, disabled: busy, onChange: (event) => setHeardAs(event.target.value) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives7.Button, { type: "submit", variant: "primary", disabled: busy || term.trim() === "", children: t("vocabularyAdd") })
    ] }),
    error51 !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: vocabulary_default.error, role: "alert", children: t("vocabularyFailed", { message: error51 }) }),
    terms === void 0 && busy && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: vocabulary_default.status, role: "status", children: t("vocabularyLoading") }),
    terms?.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: vocabulary_default.status, children: t("vocabularyEmpty") }),
    terms !== void 0 && terms.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(import_jsx_runtime14.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: vocabulary_default.status, children: t("vocabulary", { count: String(confirmed) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { className: vocabulary_default.terms, children: terms.map((item) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("li", { className: vocabulary_default.row, children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { className: vocabulary_default.term, children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("strong", { children: item.term }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { "data-confirmed": item.status === "confirmed", children: t(item.status === "confirmed" ? "vocabularyConfirmed" : "vocabularyCandidate") })
          ] }),
          item.heardAs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { children: t("vocabularyWas", { list: item.heardAs.join(", ") }) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: vocabulary_default.actions, children: [
          item.status === "candidate" && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives7.Button, { type: "button", variant: "outline", size: "sm", disabled: busy, onClick: () => {
            void update(() => vocabulary.saveVocabularyTerm({ term: item.term, heardAs: item.heardAs, status: "confirmed" }));
          }, children: t("vocabularyConfirm") }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives7.Button, { type: "button", variant: "outline", size: "sm", disabled: busy, onClick: () => {
            void update(() => vocabulary.deleteVocabularyTerm(item.term));
          }, children: t("vocabularyDelete") })
        ] })
      ] }, item.term)) })
    ] })
  ] });
}

// packages/ui-meeting/src/client/speech-services.ts
var import_react12 = require("react");

// packages/ui-meeting/src/client/provider-choice.ts
var PROVIDER_KEY = "dsh-meeting:provider";
var REFINE_PROVIDER_KEY = "dsh-meeting:refine-provider";
function read(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function write(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
  }
}
function rememberedRefineProvider() {
  return read(REFINE_PROVIDER_KEY);
}
function rememberedProvider() {
  return read(PROVIDER_KEY) || rememberedRefineProvider();
}
function rememberRefineProvider(id) {
  write(REFINE_PROVIDER_KEY, id);
}
function rememberProvider(id) {
  write(PROVIDER_KEY, id);
}
function configuredSpeechProvider(providers, preferred) {
  return preferred.find((id) => providers.some((provider) => provider.id === id)) ?? providers[0]?.id ?? "";
}

// packages/ui-meeting/src/client/speech-services.ts
var NO_PROVIDERS = [];
function useSpeechServices(loadEnvironment, credentials, enabled) {
  const [lookup, setLookup] = (0, import_react12.useState)();
  const [attempt, retryLookup] = (0, import_react12.useState)(0);
  const [recognition, setRecognition] = (0, import_react12.useState)(rememberedProvider);
  const [refine2, setRefine] = (0, import_react12.useState)(rememberedRefineProvider);
  (0, import_react12.useEffect)(() => {
    if (!enabled) return;
    let active = true;
    void loadEnvironment().then(async (environment2) => {
      const refs = [...new Set(environment2.providers.map((provider) => provider.credentialRef))];
      const entries = await Promise.all(refs.map(async (ref) => [ref, await credentials.describe(ref)]));
      if (active) setLookup({ environment: environment2, states: Object.fromEntries(entries) });
    }).catch(() => {
      if (active) setLookup("failed");
    });
    return () => {
      active = false;
    };
  }, [enabled, loadEnvironment, credentials, attempt]);
  const current = lookup === "failed" ? void 0 : lookup;
  const environment = current?.environment;
  const providers = environment?.providers ?? NO_PROVIDERS;
  const states = current?.states ?? {};
  const configured = providers.filter((provider) => states[provider.credentialRef]?.configured === true);
  const configuredRefine = configured.filter((provider) => provider.fileLabel !== void 0);
  const recognitionId = configuredSpeechProvider(configured, [recognition, environment?.defaultProvider]);
  const refineId = configuredSpeechProvider(configuredRefine, [refine2, environment?.refineProvider, recognitionId]);
  function select(kind, id) {
    if (kind === "refine") {
      setRefine(id);
      rememberRefineProvider(id);
    } else {
      setRecognition(id);
      rememberProvider(id);
    }
  }
  async function save(provider, key, kind) {
    if (await credentials.store(provider.credentialRef, key) !== void 0) return false;
    setLookup((prior) => prior !== void 0 && prior !== "failed" ? { ...prior, states: { ...prior.states, [provider.credentialRef]: { configured: true, writable: true } } } : prior);
    select(kind, provider.id);
    return true;
  }
  return {
    providers,
    states,
    recognitionId,
    refineId,
    select,
    save,
    loading: lookup === void 0,
    failed: lookup === "failed",
    retry: () => {
      setLookup(void 0);
      retryLookup((value) => value + 1);
    }
  };
}

// mode/src/shell.module.css
var css4 = '.meeting-shell {\n  z-index: 30;\n  pointer-events: auto;\n  background: var(--dsw-alias-bg-base, #fff);\n  color: var(--dsw-alias-label-primary, #222);\n  --meeting-border: var(--dsw-alias-border-l2, #e4e6eb);\n  font: 14px / 1.45 -apple-system, BlinkMacSystemFont, sans-serif;\n  display: flex;\n  position: absolute;\n  inset: 0;\n  overflow: hidden;\n}\n\n[data-sidebar-drawer] > [data-shell-overlay]:has(.meeting-shell) {\n  z-index: 72;\n}\n\n.meeting-shell * {\n  box-sizing: border-box;\n}\n\n.meeting-shell button {\n  cursor: pointer;\n}\n\n.meeting-shell button:disabled {\n  cursor: default;\n  opacity: .45;\n}\n\n.meeting-shell button:focus-visible, .meeting-shell input:focus-visible, .meeting-shell textarea:focus-visible, .meeting-shell select:focus-visible {\n  outline: 2px solid var(--dsw-alias-link, #4176e6);\n  outline-offset: 2px;\n}\n\n.meeting-nav {\n  width: var(--meeting-panel-width, 224px);\n  background: var(--dsw-specific-sidebar-fill, #f5f6f8);\n  border-right: 1px solid var(--meeting-border);\n  flex-direction: column;\n  flex: none;\n  gap: 12px;\n  padding: 20px 12px 12px;\n  display: flex;\n}\n\n.meeting-brand {\n  align-items: center;\n  gap: 8px;\n  min-height: 28px;\n  padding: 0 8px;\n  font-size: 15px;\n  font-weight: 600;\n  display: flex;\n}\n\n.meeting-brand svg {\n  flex: none;\n  width: 18px;\n  height: 18px;\n}\n\n.meeting-nav h2, .meeting-controls h2 {\n  color: var(--dsw-alias-label-secondary, #646972);\n  margin: 6px 0;\n  font-size: 12px;\n  font-weight: 600;\n}\n\n.meeting-nav h2 {\n  padding: 6px 8px 0;\n}\n\n.meeting-primary {\n  background: var(--dsw-alias-button-primary-fill, #17191d);\n  min-height: 36px;\n  color: var(--dsw-alias-label-primary-foreground, #fff);\n  font: inherit;\n  border: 0;\n  border-radius: 8px;\n}\n\n.meeting-nav input {\n  border: 1px solid var(--meeting-border);\n  background: var(--dsw-alias-bg-base, #fff);\n  width: 100%;\n  min-width: 0;\n  height: 34px;\n  color: inherit;\n  font: inherit;\n  border-radius: 8px;\n  padding: 7px 10px;\n  font-size: 13px;\n}\n\n.meeting-list {\n  flex: 1;\n  min-height: 0;\n  overflow: auto;\n}\n\n.meeting-list button {\n  text-align: left;\n  width: 100%;\n  min-height: 36px;\n  color: inherit;\n  font: inherit;\n  overflow-wrap: anywhere;\n  background: none;\n  border: 0;\n  border-radius: 8px;\n  margin: 3px 0;\n  padding: 8px 10px;\n  font-size: 13px;\n  display: block;\n}\n\n.meeting-list button:hover {\n  background: var(--dsw-specific-sidebar-nav-item-hover, #eee);\n}\n\n.meeting-list button[data-selected="true"] {\n  background: var(--dsw-specific-sidebar-nav-item-active, #e8ebf1);\n  font-weight: 500;\n}\n\n.meeting-row {\n  border-radius: 8px;\n  flex-wrap: wrap;\n  align-items: center;\n  margin: 3px 0;\n  display: flex;\n  position: relative;\n}\n\n.meeting-row:hover {\n  background: var(--dsw-specific-sidebar-nav-item-hover, #eee);\n}\n\n.meeting-row[data-selected="true"] {\n  background: var(--dsw-specific-sidebar-nav-item-active, #e8ebf1);\n}\n\n.meeting-list .meeting-row-open {\n  flex: 1;\n  width: auto;\n  min-width: 0;\n  margin: 0;\n  background: none !important;\n}\n\n.meeting-list .meeting-row-remove {\n  text-align: center;\n  width: 28px;\n  min-height: 28px;\n  color: var(--dsw-alias-label-secondary, #646972);\n  opacity: 0;\n  flex: none;\n  margin: 0 4px 0 0;\n  padding: 0;\n  font-size: 16px;\n  line-height: 1;\n  display: block;\n}\n\n.meeting-row:hover .meeting-row-remove, .meeting-row-remove:focus-visible, .meeting-row[data-selected="true"] .meeting-row-remove {\n  opacity: 1;\n}\n\n@media (hover: none) {\n  .meeting-list .meeting-row-remove {\n    opacity: 1;\n    width: 36px;\n    min-height: 36px;\n  }\n}\n\n.meeting-row-confirm {\n  flex-basis: 100%;\n  padding: 4px 10px 10px;\n  font-size: 12px;\n  line-height: 1.5;\n}\n\n.meeting-row-confirm p {\n  overflow-wrap: anywhere;\n  margin: 0 0 8px;\n}\n\n.meeting-row-confirm p[role="alert"] {\n  color: var(--dsw-alias-label-danger, #c0392b);\n}\n\n.meeting-row-confirm > div {\n  justify-content: flex-end;\n  gap: 6px;\n  display: flex;\n}\n\n.meeting-list .meeting-row-confirm button {\n  text-align: center;\n  border: 1px solid var(--meeting-border);\n  width: auto;\n  min-height: 30px;\n  margin: 0;\n  padding: 4px 10px;\n  font-size: 12px;\n  display: inline-block;\n}\n\n.meeting-list .meeting-row-confirm .meeting-row-confirm-delete {\n  background: var(--dsw-alias-label-danger, #c0392b);\n  color: #fff;\n  border-color: #0000;\n}\n\n.meeting-return {\n  color: var(--dsw-alias-label-secondary, #646972);\n  font: inherit;\n  background: none;\n  border: 0;\n  border-radius: 8px;\n  padding: 8px;\n  font-size: 12px;\n}\n\n.meeting-return:hover {\n  background: var(--dsw-specific-sidebar-nav-item-hover, #eee);\n}\n\n.meeting-main {\n  flex-direction: column;\n  flex: 1;\n  min-width: 0;\n  min-height: 0;\n  display: flex;\n}\n\n.meeting-toolbar {\n  border-bottom: 1px solid var(--meeting-border);\n  flex: none;\n  align-items: center;\n  gap: 8px;\n  padding: 0 20px;\n  display: flex;\n}\n\n.meeting-toolbar nav {\n  scrollbar-width: none;\n  flex: 1;\n  gap: clamp(8px, 2vw, 20px);\n  min-width: 0;\n  display: flex;\n  overflow-x: auto;\n}\n\n.meeting-toolbar nav button {\n  min-height: 46px;\n  color: var(--dsw-alias-label-secondary, #646972);\n  font: inherit;\n  white-space: nowrap;\n  background: none;\n  border: 0;\n  border-bottom: 2px solid #0000;\n  flex: none;\n  padding: 10px 2px;\n  font-size: 13px;\n}\n\n.meeting-toolbar nav button:focus-visible {\n  outline-offset: -2px;\n}\n\n.meeting-toolbar nav button[aria-selected="true"] {\n  border-bottom-color: var(--dsw-alias-link, #4176e6);\n  color: var(--dsw-alias-link, #4176e6);\n  font-weight: 500;\n}\n\n.meeting-split-toggle {\n  border: 1px solid var(--meeting-border);\n  width: 34px;\n  height: 34px;\n  color: var(--dsw-alias-label-secondary, #646972);\n  background: none;\n  border-radius: 8px;\n  flex: none;\n  place-items: center;\n  padding: 0;\n  display: grid;\n}\n\n.meeting-split-toggle svg {\n  transform: rotate(90deg);\n}\n\n.meeting-split-toggle:hover, .meeting-split-toggle[aria-pressed="true"] {\n  background: var(--dsw-alias-bg-module-platform, #f5f6f8);\n}\n\n.meeting-split-toggle[aria-pressed="true"] {\n  color: var(--dsw-alias-link, #4176e6);\n}\n\n.meeting-panes {\n  flex: 1;\n  grid-template-rows: minmax(0, 1fr);\n  min-height: 0;\n  display: grid;\n}\n\n.meeting-panes[data-split="true"] {\n  grid-template-rows: minmax(0,var(--meeting-split-top, 1fr)) auto minmax(0,var(--meeting-split-bottom, 1fr));\n}\n\n.meeting-content {\n  flex-direction: column;\n  min-width: 0;\n  min-height: 0;\n  display: flex;\n  position: relative;\n}\n\n.meeting-content[data-view="assist"], .meeting-content[data-view="meeting"], .meeting-content[data-view="vocabulary"] {\n  overscroll-behavior: contain;\n  display: block;\n  overflow: auto;\n}\n\n.meeting-content[data-pane="bottom"] [data-conversation-scroll] {\n  overscroll-behavior: contain;\n}\n\n.meeting-split-picker {\n  border-block: 1px solid var(--meeting-border);\n  background: var(--dsw-alias-bg-module-platform, #f5f6f8);\n  color: var(--dsw-alias-label-secondary, #646972);\n  gap: 8px;\n  padding-inline: 20px;\n  font-size: 12px;\n  display: flex;\n}\n\n.meeting-split-picker label {\n  flex: none;\n  align-items: center;\n  gap: 8px;\n  padding-block: 4px;\n  display: flex;\n}\n\n.meeting-split-handle {\n  cursor: row-resize;\n  touch-action: none;\n  border-radius: 4px;\n  flex: 1;\n  place-items: center;\n  min-width: 0;\n  display: grid;\n}\n\n.meeting-split-handle:after {\n  content: "";\n  opacity: .45;\n  background: currentColor;\n  border-radius: 2px;\n  width: 28px;\n  height: 4px;\n}\n\n.meeting-split-handle:hover:after, .meeting-split-handle[data-dragging="true"]:after {\n  background: var(--dsw-alias-link, #4176e6);\n  opacity: 1;\n}\n\n.meeting-split-handle:focus-visible {\n  outline: 2px solid var(--dsw-alias-link, #4176e6);\n  outline-offset: -2px;\n}\n\n.meeting-split-picker select {\n  border: 1px solid var(--meeting-border);\n  background: var(--dsw-alias-bg-base, #fff);\n  min-height: 28px;\n  color: var(--dsw-alias-label-primary, #222);\n  font: inherit;\n  border-radius: 6px;\n  padding: 2px 8px;\n}\n\n.meeting-owned-view {\n  flex-direction: column;\n  flex: 1 0 auto;\n  min-height: 0;\n  display: flex;\n}\n\n.meeting-summary {\n  flex-direction: column;\n  flex: 1;\n  min-height: 0;\n  padding: 20px clamp(16px, 4vw, 44px);\n  display: flex;\n  overflow: auto;\n}\n\n.meeting-summary-picker, .meeting-summary-document {\n  width: 100%;\n  max-width: 74ch;\n  margin-inline: auto;\n}\n\n.meeting-summary-picker select {\n  border: 1px solid var(--meeting-border);\n  background: var(--dsw-alias-bg-base, #fff);\n  max-width: 100%;\n  min-height: 32px;\n  color: inherit;\n  font: inherit;\n  border-radius: 8px;\n  padding: 4px 8px;\n  font-size: 13px;\n}\n\n.meeting-summary-picker select:focus-visible {\n  outline: 2px solid var(--dsw-alias-link, #4176e6);\n  outline-offset: 2px;\n}\n\n.meeting-summary-document {\n  overflow-wrap: anywhere;\n  padding: 18px 0 32px;\n}\n\n.meeting-summary-document > time {\n  color: var(--dsw-alias-label-secondary, #646972);\n  margin-bottom: 16px;\n  font-size: 12px;\n  display: block;\n}\n\n.meeting-summary-document h2 {\n  margin-block: 1.65em .5em;\n  font-size: 1.2em;\n}\n\n.meeting-summary-document h2:first-child {\n  margin-top: 0;\n}\n\n.meeting-summary-placeholder {\n  text-align: center;\n  flex-direction: column;\n  flex: 1;\n  justify-content: center;\n  align-items: center;\n  gap: 12px;\n  padding: 24px 0;\n  display: flex;\n}\n\n.meeting-summary-placeholder p {\n  overflow-wrap: anywhere;\n  max-width: 46ch;\n  color: var(--dsw-alias-label-secondary, #646972);\n  margin: 0;\n}\n\n.meeting-summary-placeholder p[role="alert"] {\n  color: var(--dsw-alias-label-danger, #c0392b);\n}\n\n.meeting-summary-placeholder button {\n  min-height: 40px;\n  padding: 8px 20px;\n  font-weight: 500;\n}\n\n.meeting-chat-empty {\n  color: var(--dsw-alias-label-tertiary, #9297a1);\n  text-align: center;\n  flex: 1;\n  justify-content: center;\n  align-items: center;\n  padding: 24px;\n  font-size: 13px;\n  display: flex;\n}\n\n.meeting-controls {\n  width: var(--meeting-panel-width, 308px);\n  border-left: 1px solid var(--meeting-border);\n  background: var(--dsw-alias-bg-base, #fff);\n  flex: none;\n  min-height: 0;\n  padding: 20px 16px 16px;\n  overflow: auto;\n}\n\n.meeting-controls > h2 {\n  color: var(--dsw-alias-label-primary, #222);\n  margin: 4px 0 14px;\n  font-size: 13px;\n}\n\n.meeting-usage {\n  border: 1px solid var(--meeting-border);\n  border-radius: 9px;\n  min-width: 0;\n  margin-top: 12px;\n  padding: 11px 12px;\n  font-size: 12px;\n  line-height: 1.5;\n}\n\n.meeting-usage[data-detail="true"] {\n  border: 0;\n  border-bottom: 1px solid var(--meeting-border);\n  border-radius: 0;\n  flex: none;\n  max-height: 45%;\n  margin: 0;\n  padding: 10px 16px;\n  overflow: auto;\n}\n\n.meeting-usage-title, .meeting-usage-breakdown dl > div {\n  justify-content: space-between;\n  align-items: baseline;\n  gap: 8px;\n  display: flex;\n}\n\n.meeting-usage-title {\n  flex-wrap: wrap;\n}\n\n.meeting-usage-title span, .meeting-usage small, .meeting-usage dt, .meeting-usage p {\n  color: var(--dsw-alias-label-secondary, #646972);\n}\n\n.meeting-usage p {\n  margin: 6px 0 0;\n}\n\n.meeting-usage-totals {\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 12px;\n  margin: 8px 0 0;\n  display: grid;\n}\n\n.meeting-usage[data-detail="true"] .meeting-usage-totals {\n  grid-template-columns: repeat(2, minmax(0, 180px));\n  gap: 24px;\n}\n\n.meeting-usage dd {\n  margin: 0;\n}\n\n.meeting-usage-cost {\n  overflow-wrap: anywhere;\n  font-variant-numeric: tabular-nums;\n}\n\n.meeting-usage-cost strong {\n  font-size: 14px;\n}\n\n.meeting-usage small {\n  font-size: 11px;\n  display: block;\n}\n\n.meeting-usage-breakdown {\n  margin-top: 8px;\n}\n\n.meeting-usage-breakdown summary {\n  cursor: pointer;\n}\n\n.meeting-usage-breakdown dl {\n  margin: 4px 0 0;\n}\n\n.meeting-usage-breakdown dl > div {\n  border-top: 1px solid var(--meeting-border);\n  padding: 4px 0;\n}\n\n.meeting-usage-breakdown dd {\n  text-align: right;\n}\n\n.meeting-controls [data-meeting-tab] {\n  gap: 10px;\n  height: auto;\n  padding: 0;\n  overflow: visible;\n}\n\n.meeting-speech-empty {\n  flex-direction: column;\n  display: flex;\n}\n\n.meeting-controls [data-meeting-tab] > p {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n}\n\n.meeting-controls [data-meeting-tab] fieldset {\n  gap: 7px;\n  padding: 8px 10px;\n}\n\n.meeting-controls [data-meeting-tab] fieldset select {\n  min-height: 30px;\n  font-size: 12px;\n}\n\n.meeting-controls [data-meeting-tab] details {\n  gap: 6px;\n  padding: 8px 10px;\n}\n\n.meeting-controls [data-meeting-tab] details p {\n  margin: 4px 0;\n  font-size: 12px;\n}\n\n.meeting-controls [data-meeting-tab] summary {\n  font-size: 12px;\n}\n\n.meeting-controls [data-meeting-tab] > div:has( > button) {\n  width: 100%;\n}\n\n.meeting-controls [data-meeting-tab] > div > button {\n  width: 100%;\n}\n\n.meeting-empty {\n  color: var(--dsw-alias-label-secondary, #646972);\n  flex: 1;\n  padding: 60px 30px;\n}\n\n@media (width <= 1050px) {\n  .meeting-nav {\n    width: var(--meeting-panel-width, 196px);\n  }\n\n  .meeting-controls {\n    width: var(--meeting-panel-width, 284px);\n    padding: 16px 12px;\n  }\n}\n\n.meeting-list-toggle, .meeting-controls-toggle {\n  display: none;\n}\n\n.meeting-nav-close, .meeting-controls-close {\n  color: var(--dsw-alias-label-secondary, #646972);\n  font: inherit;\n  background: none;\n  border: 0;\n  border-radius: 6px;\n  padding: 2px 6px;\n  font-size: 12px;\n  font-weight: 400;\n}\n\n.meeting-nav-close:hover, .meeting-controls-close:hover {\n  background: var(--dsw-specific-sidebar-nav-item-hover, #eee);\n}\n\n.meeting-nav-close {\n  margin-left: auto;\n}\n\n.meeting-controls {\n  position: relative;\n}\n\n.meeting-controls-close {\n  position: absolute;\n  top: 20px;\n  right: 12px;\n}\n\n.meeting-resizer {\n  z-index: 5;\n  cursor: col-resize;\n  touch-action: none;\n  flex: none;\n  width: 7px;\n  margin: 0 -4px 0 -3px;\n  position: relative;\n}\n\n.meeting-resizer:after {\n  content: "";\n  background: none;\n  width: 1px;\n  transition: background .12s;\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: 3px;\n}\n\n.meeting-resizer:hover:after, .meeting-resizer:focus-visible:after, .meeting-resizer[data-dragging="true"]:after {\n  background: var(--dsw-alias-link, #4176e6);\n  width: 3px;\n  left: 2px;\n}\n\n.meeting-resizer:focus-visible {\n  outline: none;\n}\n\n@media (width >= 901px) {\n  .meeting-shell[data-nav-collapsed="true"] .meeting-nav, .meeting-shell[data-nav-collapsed="true"] .meeting-nav + .meeting-resizer {\n    display: none;\n  }\n\n  .meeting-shell[data-nav-collapsed="true"] .meeting-list-toggle {\n    z-index: 41;\n    border: 1px solid var(--meeting-border);\n    background: var(--dsw-alias-bg-base, #fff);\n    min-height: 32px;\n    color: inherit;\n    font: inherit;\n    border-radius: 8px;\n    padding: 4px 10px;\n    display: block;\n    position: absolute;\n    top: 7px;\n    left: 12px;\n  }\n\n  .meeting-shell[data-nav-collapsed="true"] .meeting-toolbar {\n    padding-left: 62px;\n  }\n\n  .meeting-controls[data-collapsed="true"], .meeting-resizer:has( + .meeting-controls[data-collapsed="true"]) {\n    display: none;\n  }\n\n  .meeting-main:has( ~ .meeting-controls[data-collapsed="true"]) .meeting-controls-toggle {\n    border: 1px solid var(--meeting-border);\n    background: var(--dsw-alias-bg-base, #fff);\n    min-height: 32px;\n    color: inherit;\n    font: inherit;\n    border-radius: 8px;\n    flex: none;\n    padding: 4px 10px;\n    font-size: 13px;\n    display: block;\n  }\n}\n\n@media (width <= 900px) {\n  .meeting-resizer {\n    display: none;\n  }\n\n  .meeting-controls {\n    position: absolute;\n  }\n\n  .meeting-controls-close {\n    position: static;\n  }\n\n  .meeting-list-toggle, .meeting-nav-close, .meeting-controls-toggle, .meeting-controls-close {\n    border: 1px solid var(--meeting-border);\n    background: var(--dsw-alias-bg-base, #fff);\n    min-height: 36px;\n    color: inherit;\n    font: inherit;\n    border-radius: 8px;\n    padding: 6px 10px;\n    display: block;\n  }\n\n  .meeting-list-toggle {\n    z-index: 41;\n    position: absolute;\n    top: 5px;\n    left: 10px;\n  }\n\n  .meeting-nav {\n    z-index: 42;\n    width: 244px;\n    display: none;\n    position: absolute;\n    top: 0;\n    bottom: 0;\n    left: 0;\n    box-shadow: 6px 0 24px #0002;\n  }\n\n  .meeting-shell[data-nav-open="true"] .meeting-nav {\n    display: flex;\n  }\n\n  .meeting-brand {\n    padding: 0;\n  }\n\n  .meeting-nav-close {\n    margin-left: auto;\n  }\n\n  .meeting-toolbar {\n    gap: 6px;\n    padding: 0 10px 0 58px;\n  }\n\n  .meeting-controls-toggle {\n    flex: none;\n    font-size: 12px;\n  }\n\n  .meeting-split-picker {\n    padding-inline: 12px;\n  }\n\n  .meeting-controls {\n    z-index: 43;\n    width: min(340px, 90vw);\n    display: none;\n    position: absolute;\n    top: 0;\n    bottom: 0;\n    right: 0;\n    box-shadow: -6px 0 24px #0002;\n  }\n\n  .meeting-controls[data-open="true"] {\n    display: block;\n  }\n\n  .meeting-controls-close {\n    margin-left: auto;\n  }\n}\n';
if (typeof document !== "undefined") {
  const tag = document.createElement("style");
  tag.dataset.plugin = "dsh-meeting-mode";
  tag.textContent = css4;
  document.head.appendChild(tag);
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/external.js
var external_exports = {};
__export(external_exports, {
  $brand: () => $brand,
  $input: () => $input,
  $output: () => $output,
  NEVER: () => NEVER,
  TimePrecision: () => TimePrecision,
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBase64: () => ZodBase64,
  ZodBase64URL: () => ZodBase64URL,
  ZodBigInt: () => ZodBigInt,
  ZodBigIntFormat: () => ZodBigIntFormat,
  ZodBoolean: () => ZodBoolean,
  ZodCIDRv4: () => ZodCIDRv4,
  ZodCIDRv6: () => ZodCIDRv6,
  ZodCUID: () => ZodCUID,
  ZodCUID2: () => ZodCUID2,
  ZodCatch: () => ZodCatch,
  ZodCodec: () => ZodCodec,
  ZodCustom: () => ZodCustom,
  ZodCustomStringFormat: () => ZodCustomStringFormat,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodE164: () => ZodE164,
  ZodEmail: () => ZodEmail,
  ZodEmoji: () => ZodEmoji,
  ZodEnum: () => ZodEnum,
  ZodError: () => ZodError,
  ZodExactOptional: () => ZodExactOptional,
  ZodFile: () => ZodFile,
  ZodFirstPartyTypeKind: () => ZodFirstPartyTypeKind,
  ZodFunction: () => ZodFunction,
  ZodGUID: () => ZodGUID,
  ZodIPv4: () => ZodIPv4,
  ZodIPv6: () => ZodIPv6,
  ZodISODate: () => ZodISODate,
  ZodISODateTime: () => ZodISODateTime,
  ZodISODuration: () => ZodISODuration,
  ZodISOTime: () => ZodISOTime,
  ZodIntersection: () => ZodIntersection,
  ZodIssueCode: () => ZodIssueCode,
  ZodJWT: () => ZodJWT,
  ZodKSUID: () => ZodKSUID,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMAC: () => ZodMAC,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNanoID: () => ZodNanoID,
  ZodNever: () => ZodNever,
  ZodNonOptional: () => ZodNonOptional,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodNumberFormat: () => ZodNumberFormat,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodPipe: () => ZodPipe,
  ZodPrefault: () => ZodPrefault,
  ZodPreprocess: () => ZodPreprocess,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRealError: () => ZodRealError,
  ZodRecord: () => ZodRecord,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodStringFormat: () => ZodStringFormat,
  ZodSuccess: () => ZodSuccess,
  ZodSymbol: () => ZodSymbol,
  ZodTemplateLiteral: () => ZodTemplateLiteral,
  ZodTransform: () => ZodTransform,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodULID: () => ZodULID,
  ZodURL: () => ZodURL,
  ZodUUID: () => ZodUUID,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  ZodXID: () => ZodXID,
  ZodXor: () => ZodXor,
  _ZodString: () => _ZodString,
  _default: () => _default2,
  _function: () => _function,
  any: () => any,
  array: () => array,
  base64: () => base642,
  base64url: () => base64url2,
  bigint: () => bigint2,
  boolean: () => boolean2,
  catch: () => _catch2,
  check: () => check,
  cidrv4: () => cidrv42,
  cidrv6: () => cidrv62,
  clone: () => clone,
  codec: () => codec,
  coerce: () => coerce_exports,
  config: () => config,
  core: () => core_exports2,
  cuid: () => cuid3,
  cuid2: () => cuid22,
  custom: () => custom,
  date: () => date3,
  decode: () => decode2,
  decodeAsync: () => decodeAsync2,
  describe: () => describe2,
  discriminatedUnion: () => discriminatedUnion,
  e164: () => e1642,
  email: () => email2,
  emoji: () => emoji2,
  encode: () => encode2,
  encodeAsync: () => encodeAsync2,
  endsWith: () => _endsWith,
  enum: () => _enum2,
  exactOptional: () => exactOptional,
  file: () => file,
  flattenError: () => flattenError,
  float32: () => float32,
  float64: () => float64,
  formatError: () => formatError,
  fromJSONSchema: () => fromJSONSchema,
  function: () => _function,
  getErrorMap: () => getErrorMap,
  globalRegistry: () => globalRegistry,
  gt: () => _gt,
  gte: () => _gte,
  guid: () => guid2,
  hash: () => hash,
  hex: () => hex2,
  hostname: () => hostname2,
  httpUrl: () => httpUrl,
  includes: () => _includes,
  instanceof: () => _instanceof,
  int: () => int,
  int32: () => int32,
  int64: () => int64,
  intersection: () => intersection,
  invertCodec: () => invertCodec,
  ipv4: () => ipv42,
  ipv6: () => ipv62,
  iso: () => iso_exports,
  json: () => json,
  jwt: () => jwt,
  keyof: () => keyof,
  ksuid: () => ksuid2,
  lazy: () => lazy,
  length: () => _length,
  literal: () => literal,
  locales: () => locales_exports,
  looseObject: () => looseObject,
  looseRecord: () => looseRecord,
  lowercase: () => _lowercase,
  lt: () => _lt,
  lte: () => _lte,
  mac: () => mac2,
  map: () => map,
  maxLength: () => _maxLength,
  maxSize: () => _maxSize,
  meta: () => meta2,
  mime: () => _mime,
  minLength: () => _minLength,
  minSize: () => _minSize,
  multipleOf: () => _multipleOf,
  nan: () => nan,
  nanoid: () => nanoid2,
  nativeEnum: () => nativeEnum,
  negative: () => _negative,
  never: () => never,
  nonnegative: () => _nonnegative,
  nonoptional: () => nonoptional,
  nonpositive: () => _nonpositive,
  normalize: () => _normalize,
  null: () => _null3,
  nullable: () => nullable,
  nullish: () => nullish2,
  number: () => number2,
  object: () => object,
  optional: () => optional,
  overwrite: () => _overwrite,
  parse: () => parse2,
  parseAsync: () => parseAsync2,
  partialRecord: () => partialRecord,
  pipe: () => pipe,
  positive: () => _positive,
  prefault: () => prefault,
  preprocess: () => preprocess,
  prettifyError: () => prettifyError,
  promise: () => promise,
  property: () => _property,
  readonly: () => readonly,
  record: () => record,
  refine: () => refine,
  regex: () => _regex,
  regexes: () => regexes_exports,
  registry: () => registry,
  safeDecode: () => safeDecode2,
  safeDecodeAsync: () => safeDecodeAsync2,
  safeEncode: () => safeEncode2,
  safeEncodeAsync: () => safeEncodeAsync2,
  safeParse: () => safeParse2,
  safeParseAsync: () => safeParseAsync2,
  set: () => set,
  setErrorMap: () => setErrorMap,
  size: () => _size,
  slugify: () => _slugify,
  startsWith: () => _startsWith,
  strictObject: () => strictObject,
  string: () => string2,
  stringFormat: () => stringFormat,
  stringbool: () => stringbool,
  success: () => success,
  superRefine: () => superRefine,
  symbol: () => symbol,
  templateLiteral: () => templateLiteral,
  toJSONSchema: () => toJSONSchema,
  toLowerCase: () => _toLowerCase,
  toUpperCase: () => _toUpperCase,
  transform: () => transform,
  treeifyError: () => treeifyError,
  trim: () => _trim,
  tuple: () => tuple,
  uint32: () => uint32,
  uint64: () => uint64,
  ulid: () => ulid2,
  undefined: () => _undefined3,
  union: () => union,
  unknown: () => unknown,
  uppercase: () => _uppercase,
  url: () => url,
  util: () => util_exports,
  uuid: () => uuid2,
  uuidv4: () => uuidv4,
  uuidv6: () => uuidv6,
  uuidv7: () => uuidv7,
  void: () => _void2,
  xid: () => xid2,
  xor: () => xor
});

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/index.js
var core_exports2 = {};
__export(core_exports2, {
  $ZodAny: () => $ZodAny,
  $ZodArray: () => $ZodArray,
  $ZodAsyncError: () => $ZodAsyncError,
  $ZodBase64: () => $ZodBase64,
  $ZodBase64URL: () => $ZodBase64URL,
  $ZodBigInt: () => $ZodBigInt,
  $ZodBigIntFormat: () => $ZodBigIntFormat,
  $ZodBoolean: () => $ZodBoolean,
  $ZodCIDRv4: () => $ZodCIDRv4,
  $ZodCIDRv6: () => $ZodCIDRv6,
  $ZodCUID: () => $ZodCUID,
  $ZodCUID2: () => $ZodCUID2,
  $ZodCatch: () => $ZodCatch,
  $ZodCheck: () => $ZodCheck,
  $ZodCheckBigIntFormat: () => $ZodCheckBigIntFormat,
  $ZodCheckEndsWith: () => $ZodCheckEndsWith,
  $ZodCheckGreaterThan: () => $ZodCheckGreaterThan,
  $ZodCheckIncludes: () => $ZodCheckIncludes,
  $ZodCheckLengthEquals: () => $ZodCheckLengthEquals,
  $ZodCheckLessThan: () => $ZodCheckLessThan,
  $ZodCheckLowerCase: () => $ZodCheckLowerCase,
  $ZodCheckMaxLength: () => $ZodCheckMaxLength,
  $ZodCheckMaxSize: () => $ZodCheckMaxSize,
  $ZodCheckMimeType: () => $ZodCheckMimeType,
  $ZodCheckMinLength: () => $ZodCheckMinLength,
  $ZodCheckMinSize: () => $ZodCheckMinSize,
  $ZodCheckMultipleOf: () => $ZodCheckMultipleOf,
  $ZodCheckNumberFormat: () => $ZodCheckNumberFormat,
  $ZodCheckOverwrite: () => $ZodCheckOverwrite,
  $ZodCheckProperty: () => $ZodCheckProperty,
  $ZodCheckRegex: () => $ZodCheckRegex,
  $ZodCheckSizeEquals: () => $ZodCheckSizeEquals,
  $ZodCheckStartsWith: () => $ZodCheckStartsWith,
  $ZodCheckStringFormat: () => $ZodCheckStringFormat,
  $ZodCheckUpperCase: () => $ZodCheckUpperCase,
  $ZodCodec: () => $ZodCodec,
  $ZodCustom: () => $ZodCustom,
  $ZodCustomStringFormat: () => $ZodCustomStringFormat,
  $ZodDate: () => $ZodDate,
  $ZodDefault: () => $ZodDefault,
  $ZodDiscriminatedUnion: () => $ZodDiscriminatedUnion,
  $ZodE164: () => $ZodE164,
  $ZodEmail: () => $ZodEmail,
  $ZodEmoji: () => $ZodEmoji,
  $ZodEncodeError: () => $ZodEncodeError,
  $ZodEnum: () => $ZodEnum,
  $ZodError: () => $ZodError,
  $ZodExactOptional: () => $ZodExactOptional,
  $ZodFile: () => $ZodFile,
  $ZodFunction: () => $ZodFunction,
  $ZodGUID: () => $ZodGUID,
  $ZodIPv4: () => $ZodIPv4,
  $ZodIPv6: () => $ZodIPv6,
  $ZodISODate: () => $ZodISODate,
  $ZodISODateTime: () => $ZodISODateTime,
  $ZodISODuration: () => $ZodISODuration,
  $ZodISOTime: () => $ZodISOTime,
  $ZodIntersection: () => $ZodIntersection,
  $ZodJWT: () => $ZodJWT,
  $ZodKSUID: () => $ZodKSUID,
  $ZodLazy: () => $ZodLazy,
  $ZodLiteral: () => $ZodLiteral,
  $ZodMAC: () => $ZodMAC,
  $ZodMap: () => $ZodMap,
  $ZodNaN: () => $ZodNaN,
  $ZodNanoID: () => $ZodNanoID,
  $ZodNever: () => $ZodNever,
  $ZodNonOptional: () => $ZodNonOptional,
  $ZodNull: () => $ZodNull,
  $ZodNullable: () => $ZodNullable,
  $ZodNumber: () => $ZodNumber,
  $ZodNumberFormat: () => $ZodNumberFormat,
  $ZodObject: () => $ZodObject,
  $ZodObjectJIT: () => $ZodObjectJIT,
  $ZodOptional: () => $ZodOptional,
  $ZodPipe: () => $ZodPipe,
  $ZodPrefault: () => $ZodPrefault,
  $ZodPreprocess: () => $ZodPreprocess,
  $ZodPromise: () => $ZodPromise,
  $ZodReadonly: () => $ZodReadonly,
  $ZodRealError: () => $ZodRealError,
  $ZodRecord: () => $ZodRecord,
  $ZodRegistry: () => $ZodRegistry,
  $ZodSet: () => $ZodSet,
  $ZodString: () => $ZodString,
  $ZodStringFormat: () => $ZodStringFormat,
  $ZodSuccess: () => $ZodSuccess,
  $ZodSymbol: () => $ZodSymbol,
  $ZodTemplateLiteral: () => $ZodTemplateLiteral,
  $ZodTransform: () => $ZodTransform,
  $ZodTuple: () => $ZodTuple,
  $ZodType: () => $ZodType,
  $ZodULID: () => $ZodULID,
  $ZodURL: () => $ZodURL,
  $ZodUUID: () => $ZodUUID,
  $ZodUndefined: () => $ZodUndefined,
  $ZodUnion: () => $ZodUnion,
  $ZodUnknown: () => $ZodUnknown,
  $ZodVoid: () => $ZodVoid,
  $ZodXID: () => $ZodXID,
  $ZodXor: () => $ZodXor,
  $brand: () => $brand,
  $constructor: () => $constructor,
  $input: () => $input,
  $output: () => $output,
  Doc: () => Doc,
  JSONSchema: () => json_schema_exports,
  JSONSchemaGenerator: () => JSONSchemaGenerator,
  NEVER: () => NEVER,
  TimePrecision: () => TimePrecision,
  _any: () => _any,
  _array: () => _array,
  _base64: () => _base64,
  _base64url: () => _base64url,
  _bigint: () => _bigint,
  _boolean: () => _boolean,
  _catch: () => _catch,
  _check: () => _check,
  _cidrv4: () => _cidrv4,
  _cidrv6: () => _cidrv6,
  _coercedBigint: () => _coercedBigint,
  _coercedBoolean: () => _coercedBoolean,
  _coercedDate: () => _coercedDate,
  _coercedNumber: () => _coercedNumber,
  _coercedString: () => _coercedString,
  _cuid: () => _cuid,
  _cuid2: () => _cuid2,
  _custom: () => _custom,
  _date: () => _date,
  _decode: () => _decode,
  _decodeAsync: () => _decodeAsync,
  _default: () => _default,
  _discriminatedUnion: () => _discriminatedUnion,
  _e164: () => _e164,
  _email: () => _email,
  _emoji: () => _emoji2,
  _encode: () => _encode,
  _encodeAsync: () => _encodeAsync,
  _endsWith: () => _endsWith,
  _enum: () => _enum,
  _file: () => _file,
  _float32: () => _float32,
  _float64: () => _float64,
  _gt: () => _gt,
  _gte: () => _gte,
  _guid: () => _guid,
  _includes: () => _includes,
  _int: () => _int,
  _int32: () => _int32,
  _int64: () => _int64,
  _intersection: () => _intersection,
  _ipv4: () => _ipv4,
  _ipv6: () => _ipv6,
  _isoDate: () => _isoDate,
  _isoDateTime: () => _isoDateTime,
  _isoDuration: () => _isoDuration,
  _isoTime: () => _isoTime,
  _jwt: () => _jwt,
  _ksuid: () => _ksuid,
  _lazy: () => _lazy,
  _length: () => _length,
  _literal: () => _literal,
  _lowercase: () => _lowercase,
  _lt: () => _lt,
  _lte: () => _lte,
  _mac: () => _mac,
  _map: () => _map,
  _max: () => _lte,
  _maxLength: () => _maxLength,
  _maxSize: () => _maxSize,
  _mime: () => _mime,
  _min: () => _gte,
  _minLength: () => _minLength,
  _minSize: () => _minSize,
  _multipleOf: () => _multipleOf,
  _nan: () => _nan,
  _nanoid: () => _nanoid,
  _nativeEnum: () => _nativeEnum,
  _negative: () => _negative,
  _never: () => _never,
  _nonnegative: () => _nonnegative,
  _nonoptional: () => _nonoptional,
  _nonpositive: () => _nonpositive,
  _normalize: () => _normalize,
  _null: () => _null2,
  _nullable: () => _nullable,
  _number: () => _number,
  _optional: () => _optional,
  _overwrite: () => _overwrite,
  _parse: () => _parse,
  _parseAsync: () => _parseAsync,
  _pipe: () => _pipe,
  _positive: () => _positive,
  _promise: () => _promise,
  _property: () => _property,
  _readonly: () => _readonly,
  _record: () => _record,
  _refine: () => _refine,
  _regex: () => _regex,
  _safeDecode: () => _safeDecode,
  _safeDecodeAsync: () => _safeDecodeAsync,
  _safeEncode: () => _safeEncode,
  _safeEncodeAsync: () => _safeEncodeAsync,
  _safeParse: () => _safeParse,
  _safeParseAsync: () => _safeParseAsync,
  _set: () => _set,
  _size: () => _size,
  _slugify: () => _slugify,
  _startsWith: () => _startsWith,
  _string: () => _string,
  _stringFormat: () => _stringFormat,
  _stringbool: () => _stringbool,
  _success: () => _success,
  _superRefine: () => _superRefine,
  _symbol: () => _symbol,
  _templateLiteral: () => _templateLiteral,
  _toLowerCase: () => _toLowerCase,
  _toUpperCase: () => _toUpperCase,
  _transform: () => _transform,
  _trim: () => _trim,
  _tuple: () => _tuple,
  _uint32: () => _uint32,
  _uint64: () => _uint64,
  _ulid: () => _ulid,
  _undefined: () => _undefined2,
  _union: () => _union,
  _unknown: () => _unknown,
  _uppercase: () => _uppercase,
  _url: () => _url,
  _uuid: () => _uuid,
  _uuidv4: () => _uuidv4,
  _uuidv6: () => _uuidv6,
  _uuidv7: () => _uuidv7,
  _void: () => _void,
  _xid: () => _xid,
  _xor: () => _xor,
  clone: () => clone,
  config: () => config,
  createStandardJSONSchemaMethod: () => createStandardJSONSchemaMethod,
  createToJSONSchemaMethod: () => createToJSONSchemaMethod,
  decode: () => decode,
  decodeAsync: () => decodeAsync,
  describe: () => describe,
  encode: () => encode,
  encodeAsync: () => encodeAsync,
  extractDefs: () => extractDefs,
  finalize: () => finalize,
  flattenError: () => flattenError,
  formatError: () => formatError,
  globalConfig: () => globalConfig,
  globalRegistry: () => globalRegistry,
  initializeContext: () => initializeContext,
  isValidBase64: () => isValidBase64,
  isValidBase64URL: () => isValidBase64URL,
  isValidJWT: () => isValidJWT,
  locales: () => locales_exports,
  meta: () => meta,
  parse: () => parse,
  parseAsync: () => parseAsync,
  prettifyError: () => prettifyError,
  process: () => process,
  regexes: () => regexes_exports,
  registry: () => registry,
  safeDecode: () => safeDecode,
  safeDecodeAsync: () => safeDecodeAsync,
  safeEncode: () => safeEncode,
  safeEncodeAsync: () => safeEncodeAsync,
  safeParse: () => safeParse,
  safeParseAsync: () => safeParseAsync,
  toDotPath: () => toDotPath,
  toJSONSchema: () => toJSONSchema,
  treeifyError: () => treeifyError,
  util: () => util_exports,
  version: () => version
});

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/core.js
var _a;
var NEVER = /* @__PURE__ */ Object.freeze({
  status: "aborted"
});
// @__NO_SIDE_EFFECTS__
function $constructor(name2, initializer3, params) {
  function init(inst, def) {
    if (!inst._zod) {
      Object.defineProperty(inst, "_zod", {
        value: {
          def,
          constr: _,
          traits: /* @__PURE__ */ new Set()
        },
        enumerable: false
      });
    }
    if (inst._zod.traits.has(name2)) {
      return;
    }
    inst._zod.traits.add(name2);
    initializer3(inst, def);
    const proto = _.prototype;
    const keys = Object.keys(proto);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;
  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name2 });
  function _(def) {
    var _a3;
    const inst = params?.Parent ? new Definition() : this;
    init(inst, def);
    (_a3 = inst._zod).deferred ?? (_a3.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name2);
    }
  });
  Object.defineProperty(_, "name", { value: name2 });
  return _;
}
var $brand = /* @__PURE__ */ Symbol("zod_brand");
var $ZodAsyncError = class extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
};
var $ZodEncodeError = class extends Error {
  constructor(name2) {
    super(`Encountered unidirectional transform during encode: ${name2}`);
    this.name = "ZodEncodeError";
  }
};
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/util.js
var util_exports = {};
__export(util_exports, {
  BIGINT_FORMAT_RANGES: () => BIGINT_FORMAT_RANGES,
  Class: () => Class,
  NUMBER_FORMAT_RANGES: () => NUMBER_FORMAT_RANGES,
  aborted: () => aborted,
  allowsEval: () => allowsEval,
  assert: () => assert,
  assertEqual: () => assertEqual,
  assertIs: () => assertIs,
  assertNever: () => assertNever,
  assertNotEqual: () => assertNotEqual,
  assignProp: () => assignProp,
  base64ToUint8Array: () => base64ToUint8Array,
  base64urlToUint8Array: () => base64urlToUint8Array,
  cached: () => cached,
  captureStackTrace: () => captureStackTrace,
  cleanEnum: () => cleanEnum,
  cleanRegex: () => cleanRegex,
  clone: () => clone,
  cloneDef: () => cloneDef,
  createTransparentProxy: () => createTransparentProxy,
  defineLazy: () => defineLazy,
  esc: () => esc,
  escapeRegex: () => escapeRegex,
  explicitlyAborted: () => explicitlyAborted,
  extend: () => extend,
  finalizeIssue: () => finalizeIssue,
  floatSafeRemainder: () => floatSafeRemainder,
  getElementAtPath: () => getElementAtPath,
  getEnumValues: () => getEnumValues,
  getLengthableOrigin: () => getLengthableOrigin,
  getParsedType: () => getParsedType,
  getSizableOrigin: () => getSizableOrigin,
  hexToUint8Array: () => hexToUint8Array,
  isObject: () => isObject,
  isPlainObject: () => isPlainObject,
  issue: () => issue,
  joinValues: () => joinValues,
  jsonStringifyReplacer: () => jsonStringifyReplacer,
  merge: () => merge,
  mergeDefs: () => mergeDefs,
  normalizeParams: () => normalizeParams,
  nullish: () => nullish,
  numKeys: () => numKeys,
  objectClone: () => objectClone,
  omit: () => omit,
  optionalKeys: () => optionalKeys,
  parsedType: () => parsedType,
  partial: () => partial,
  pick: () => pick,
  prefixIssues: () => prefixIssues,
  primitiveTypes: () => primitiveTypes,
  promiseAllObject: () => promiseAllObject,
  propertyKeyTypes: () => propertyKeyTypes,
  randomString: () => randomString,
  required: () => required,
  safeExtend: () => safeExtend,
  shallowClone: () => shallowClone,
  slugify: () => slugify,
  stringifyPrimitive: () => stringifyPrimitive,
  uint8ArrayToBase64: () => uint8ArrayToBase64,
  uint8ArrayToBase64url: () => uint8ArrayToBase64url,
  uint8ArrayToHex: () => uint8ArrayToHex,
  unwrapMessage: () => unwrapMessage
});
function assertEqual(val) {
  return val;
}
function assertNotEqual(val) {
  return val;
}
function assertIs(_arg) {
}
function assertNever(_x) {
  throw new Error("Unexpected value in exhaustive check");
}
function assert(_) {
}
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function joinValues(array2, separator = "|") {
  return array2.map((val) => stringifyPrimitive(val)).join(separator);
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set2 = false;
  return {
    get value() {
      if (!set2) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === void 0;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object2, key, getter) {
  let value = void 0;
  Object.defineProperty(object2, key, {
    get() {
      if (value === EVALUATING) {
        return void 0;
      }
      if (value === void 0) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object2, key, {
        value: v
        // configurable: true,
      });
    },
    configurable: true
  });
}
function objectClone(obj) {
  return Object.create(Object.getPrototypeOf(obj), Object.getOwnPropertyDescriptors(obj));
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function cloneDef(schema) {
  return mergeDefs(schema._zod.def);
}
function getElementAtPath(obj, path) {
  if (!path)
    return obj;
  return path.reduce((acc, key) => acc?.[key], obj);
}
function promiseAllObject(promisesObj) {
  const keys = Object.keys(promisesObj);
  const promises = keys.map((key) => promisesObj[key]);
  return Promise.all(promises).then((results) => {
    const resolvedObj = {};
    for (let i = 0; i < keys.length; i++) {
      resolvedObj[keys[i]] = results[i];
    }
    return resolvedObj;
  });
}
function randomString(length = 10) {
  const chars = "abcdefghijklmnopqrstuvwxyz";
  let str = "";
  for (let i = 0; i < length; i++) {
    str += chars[Math.floor(Math.random() * chars.length)];
  }
  return str;
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {
};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === void 0)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
function numKeys(data) {
  let keyCount = 0;
  for (const key in data) {
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      keyCount++;
    }
  }
  return keyCount;
}
var getParsedType = (data) => {
  const t = typeof data;
  switch (t) {
    case "undefined":
      return "undefined";
    case "string":
      return "string";
    case "number":
      return Number.isNaN(data) ? "nan" : "number";
    case "boolean":
      return "boolean";
    case "function":
      return "function";
    case "bigint":
      return "bigint";
    case "symbol":
      return "symbol";
    case "object":
      if (Array.isArray(data)) {
        return "array";
      }
      if (data === null) {
        return "null";
      }
      if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
        return "promise";
      }
      if (typeof Map !== "undefined" && data instanceof Map) {
        return "map";
      }
      if (typeof Set !== "undefined" && data instanceof Set) {
        return "set";
      }
      if (typeof Date !== "undefined" && data instanceof Date) {
        return "date";
      }
      if (typeof File !== "undefined" && data instanceof File) {
        return "file";
      }
      return "object";
    default:
      throw new Error(`Unknown data type: ${t}`);
  }
};
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
var primitiveTypes = /* @__PURE__ */ new Set([
  "string",
  "number",
  "bigint",
  "boolean",
  "symbol",
  "undefined"
]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== void 0) {
    if (params?.error !== void 0)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function createTransparentProxy(getter) {
  let target;
  return new Proxy({}, {
    get(_, prop, receiver) {
      target ?? (target = getter());
      return Reflect.get(target, prop, receiver);
    },
    set(_, prop, value, receiver) {
      target ?? (target = getter());
      return Reflect.set(target, prop, value, receiver);
    },
    has(_, prop) {
      target ?? (target = getter());
      return Reflect.has(target, prop);
    },
    deleteProperty(_, prop) {
      target ?? (target = getter());
      return Reflect.deleteProperty(target, prop);
    },
    ownKeys(_) {
      target ?? (target = getter());
      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor(_, prop) {
      target ?? (target = getter());
      return Reflect.getOwnPropertyDescriptor(target, prop);
    },
    defineProperty(_, prop, descriptor) {
      target ?? (target = getter());
      return Reflect.defineProperty(target, prop, descriptor);
    }
  });
}
function stringifyPrimitive(value) {
  if (typeof value === "bigint")
    return value.toString() + "n";
  if (typeof value === "string")
    return `"${value}"`;
  return `${value}`;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
var BIGINT_FORMAT_RANGES = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = {};
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        newShape[key] = currDef.shape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = { ...schema._zod.def.shape };
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        delete newShape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = schema._zod.def.shape;
    for (const key in shape) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== void 0) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function merge(a, b) {
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const def = mergeDefs(a._zod.def, {
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class2, schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".partial() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in oldShape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = Class2 ? new Class2({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      } else {
        for (const key in oldShape) {
          shape[key] = Class2 ? new Class2({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    },
    checks: []
  });
  return clone(schema, def);
}
function required(Class2, schema, mask) {
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in shape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = new Class2({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      } else {
        for (const key in oldShape) {
          shape[key] = new Class2({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    }
  });
  return clone(schema, def);
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex; i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex; i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a3;
    (_a3 = iss).path ?? (_a3.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config2) {
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config2.customError?.(iss)) ?? unwrapMessage(config2.localeError?.(iss)) ?? "Invalid input";
  const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
  rest.path ?? (rest.path = []);
  rest.message = message;
  if (ctx?.reportInput) {
    rest.input = _input;
  }
  return rest;
}
function getSizableOrigin(input) {
  if (input instanceof Set)
    return "set";
  if (input instanceof Map)
    return "map";
  if (input instanceof File)
    return "file";
  return "unknown";
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function parsedType(data) {
  const t = typeof data;
  switch (t) {
    case "number": {
      return Number.isNaN(data) ? "nan" : "number";
    }
    case "object": {
      if (data === null) {
        return "null";
      }
      if (Array.isArray(data)) {
        return "array";
      }
      const obj = data;
      if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) {
        return obj.constructor.name;
      }
    }
  }
  return t;
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}
function cleanEnum(obj) {
  return Object.entries(obj).filter(([k, _]) => {
    return Number.isNaN(Number.parseInt(k, 10));
  }).map((el) => el[1]);
}
function base64ToUint8Array(base643) {
  const binaryString = atob(base643);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}
function uint8ArrayToBase64(bytes) {
  let binaryString = "";
  for (let i = 0; i < bytes.length; i++) {
    binaryString += String.fromCharCode(bytes[i]);
  }
  return btoa(binaryString);
}
function base64urlToUint8Array(base64url3) {
  const base643 = base64url3.replace(/-/g, "+").replace(/_/g, "/");
  const padding = "=".repeat((4 - base643.length % 4) % 4);
  return base64ToUint8Array(base643 + padding);
}
function uint8ArrayToBase64url(bytes) {
  return uint8ArrayToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}
function hexToUint8Array(hex3) {
  const cleanHex = hex3.replace(/^0x/, "");
  if (cleanHex.length % 2 !== 0) {
    throw new Error("Invalid hex string length");
  }
  const bytes = new Uint8Array(cleanHex.length / 2);
  for (let i = 0; i < cleanHex.length; i += 2) {
    bytes[i / 2] = Number.parseInt(cleanHex.slice(i, i + 2), 16);
  }
  return bytes;
}
function uint8ArrayToHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}
var Class = class {
  constructor(..._args) {
  }
};

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error51, mapper = (issue2) => issue2.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error51.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error51, mapper = (issue2) => issue2.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error52, path = []) => {
    for (const issue2 of error52.issues) {
      if (issue2.code === "invalid_union" && issue2.errors.length) {
        issue2.errors.map((issues) => processError({ issues }, [...path, ...issue2.path]));
      } else if (issue2.code === "invalid_key") {
        processError({ issues: issue2.issues }, [...path, ...issue2.path]);
      } else if (issue2.code === "invalid_element") {
        processError({ issues: issue2.issues }, [...path, ...issue2.path]);
      } else {
        const fullpath = [...path, ...issue2.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue2));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue2));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }
  };
  processError(error51);
  return fieldErrors;
}
function treeifyError(error51, mapper = (issue2) => issue2.message) {
  const result = { errors: [] };
  const processError = (error52, path = []) => {
    var _a3, _b;
    for (const issue2 of error52.issues) {
      if (issue2.code === "invalid_union" && issue2.errors.length) {
        issue2.errors.map((issues) => processError({ issues }, [...path, ...issue2.path]));
      } else if (issue2.code === "invalid_key") {
        processError({ issues: issue2.issues }, [...path, ...issue2.path]);
      } else if (issue2.code === "invalid_element") {
        processError({ issues: issue2.issues }, [...path, ...issue2.path]);
      } else {
        const fullpath = [...path, ...issue2.path];
        if (fullpath.length === 0) {
          result.errors.push(mapper(issue2));
          continue;
        }
        let curr = result;
        let i = 0;
        while (i < fullpath.length) {
          const el = fullpath[i];
          const terminal = i === fullpath.length - 1;
          if (typeof el === "string") {
            curr.properties ?? (curr.properties = {});
            (_a3 = curr.properties)[el] ?? (_a3[el] = { errors: [] });
            curr = curr.properties[el];
          } else {
            curr.items ?? (curr.items = []);
            (_b = curr.items)[el] ?? (_b[el] = { errors: [] });
            curr = curr.items[el];
          }
          if (terminal) {
            curr.errors.push(mapper(issue2));
          }
          i++;
        }
      }
    }
  };
  processError(error51);
  return result;
}
function toDotPath(_path) {
  const segs = [];
  const path = _path.map((seg) => typeof seg === "object" ? seg.key : seg);
  for (const seg of path) {
    if (typeof seg === "number")
      segs.push(`[${seg}]`);
    else if (typeof seg === "symbol")
      segs.push(`[${JSON.stringify(String(seg))}]`);
    else if (/[^\w$]/.test(seg))
      segs.push(`[${JSON.stringify(seg)}]`);
    else {
      if (segs.length)
        segs.push(".");
      segs.push(seg);
    }
  }
  return segs.join("");
}
function prettifyError(error51) {
  const lines = [];
  const issues = [...error51.issues].sort((a, b) => (a.path ?? []).length - (b.path ?? []).length);
  for (const issue2 of issues) {
    lines.push(`\u2716 ${issue2.message}`);
    if (issue2.path?.length)
      lines.push(`  \u2192 at ${toDotPath(issue2.path)}`);
  }
  return lines.join("\n");
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError();
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var parse = /* @__PURE__ */ _parse($ZodRealError);
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var parseAsync = /* @__PURE__ */ _parseAsync($ZodRealError);
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError();
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parse(_Err)(schema, value, ctx);
};
var encode = /* @__PURE__ */ _encode($ZodRealError);
var _decode = (_Err) => (schema, value, _ctx) => {
  return _parse(_Err)(schema, value, _ctx);
};
var decode = /* @__PURE__ */ _decode($ZodRealError);
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parseAsync(_Err)(schema, value, ctx);
};
var encodeAsync = /* @__PURE__ */ _encodeAsync($ZodRealError);
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _parseAsync(_Err)(schema, value, _ctx);
};
var decodeAsync = /* @__PURE__ */ _decodeAsync($ZodRealError);
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var safeEncode = /* @__PURE__ */ _safeEncode($ZodRealError);
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var safeDecode = /* @__PURE__ */ _safeDecode($ZodRealError);
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync($ZodRealError);
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync($ZodRealError);

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/regexes.js
var regexes_exports = {};
__export(regexes_exports, {
  base64: () => base64,
  base64url: () => base64url,
  bigint: () => bigint,
  boolean: () => boolean,
  browserEmail: () => browserEmail,
  cidrv4: () => cidrv4,
  cidrv6: () => cidrv6,
  cuid: () => cuid,
  cuid2: () => cuid2,
  date: () => date,
  datetime: () => datetime,
  domain: () => domain,
  duration: () => duration,
  e164: () => e164,
  email: () => email,
  emoji: () => emoji,
  extendedDuration: () => extendedDuration,
  guid: () => guid,
  hex: () => hex,
  hostname: () => hostname,
  html5Email: () => html5Email,
  httpProtocol: () => httpProtocol,
  idnEmail: () => idnEmail,
  integer: () => integer,
  ipv4: () => ipv4,
  ipv6: () => ipv6,
  ksuid: () => ksuid,
  lowercase: () => lowercase,
  mac: () => mac,
  md5_base64: () => md5_base64,
  md5_base64url: () => md5_base64url,
  md5_hex: () => md5_hex,
  nanoid: () => nanoid,
  null: () => _null,
  number: () => number,
  rfc5322Email: () => rfc5322Email,
  sha1_base64: () => sha1_base64,
  sha1_base64url: () => sha1_base64url,
  sha1_hex: () => sha1_hex,
  sha256_base64: () => sha256_base64,
  sha256_base64url: () => sha256_base64url,
  sha256_hex: () => sha256_hex,
  sha384_base64: () => sha384_base64,
  sha384_base64url: () => sha384_base64url,
  sha384_hex: () => sha384_hex,
  sha512_base64: () => sha512_base64,
  sha512_base64url: () => sha512_base64url,
  sha512_hex: () => sha512_hex,
  string: () => string,
  time: () => time,
  ulid: () => ulid,
  undefined: () => _undefined,
  unicodeEmail: () => unicodeEmail,
  uppercase: () => uppercase,
  uuid: () => uuid,
  uuid4: () => uuid4,
  uuid6: () => uuid6,
  uuid7: () => uuid7,
  xid: () => xid
});
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var extendedDuration = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version2) => {
  if (!version2)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version2}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var uuid4 = /* @__PURE__ */ uuid(4);
var uuid6 = /* @__PURE__ */ uuid(6);
var uuid7 = /* @__PURE__ */ uuid(7);
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var html5Email = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
var rfc5322Email = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
var unicodeEmail = /^[^\s@"]{1,64}@[^\s@]{1,255}$/u;
var idnEmail = unicodeEmail;
var browserEmail = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var mac = (delimiter) => {
  const escapedDelim = escapeRegex(delimiter ?? ":");
  return new RegExp(`^(?:[0-9A-F]{2}${escapedDelim}){5}[0-9A-F]{2}$|^(?:[0-9a-f]{2}${escapedDelim}){5}[0-9a-f]{2}$`);
};
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var hostname = /^(?=.{1,253}\.?$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[-0-9a-zA-Z]{0,61}[0-9a-zA-Z])?)*\.?$/;
var domain = /^([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time3 = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const timeRegex = `${time3}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var bigint = /^-?\d+n?$/;
var integer = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var _null = /^null$/i;
var _undefined = /^undefined$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;
var hex = /^[0-9a-fA-F]*$/;
function fixedBase64(bodyLength, padding) {
  return new RegExp(`^[A-Za-z0-9+/]{${bodyLength}}${padding}$`);
}
function fixedBase64url(length) {
  return new RegExp(`^[A-Za-z0-9_-]{${length}}$`);
}
var md5_hex = /^[0-9a-fA-F]{32}$/;
var md5_base64 = /* @__PURE__ */ fixedBase64(22, "==");
var md5_base64url = /* @__PURE__ */ fixedBase64url(22);
var sha1_hex = /^[0-9a-fA-F]{40}$/;
var sha1_base64 = /* @__PURE__ */ fixedBase64(27, "=");
var sha1_base64url = /* @__PURE__ */ fixedBase64url(27);
var sha256_hex = /^[0-9a-fA-F]{64}$/;
var sha256_base64 = /* @__PURE__ */ fixedBase64(43, "=");
var sha256_base64url = /* @__PURE__ */ fixedBase64url(43);
var sha384_hex = /^[0-9a-fA-F]{96}$/;
var sha384_base64 = /* @__PURE__ */ fixedBase64(64, "");
var sha384_base64url = /* @__PURE__ */ fixedBase64url(64);
var sha512_hex = /^[0-9a-fA-F]{128}$/;
var sha512_base64 = /* @__PURE__ */ fixedBase64(86, "==");
var sha512_base64url = /* @__PURE__ */ fixedBase64url(86);

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a3;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a3 = inst._zod).onattach ?? (_a3.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst2) => {
    var _a3;
    (_a3 = inst2._zod.bag).multipleOf ?? (_a3.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckBigIntFormat = /* @__PURE__ */ $constructor("$ZodCheckBigIntFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  const [minimum, maximum] = BIGINT_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (input < minimum) {
      payload.issues.push({
        origin: "bigint",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "bigint",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxSize = /* @__PURE__ */ $constructor("$ZodCheckMaxSize", (inst, def) => {
  var _a3;
  $ZodCheck.init(inst, def);
  (_a3 = inst._zod.def).when ?? (_a3.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.size !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const curr = inst2._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst2._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const size = input.size;
    if (size <= def.maximum)
      return;
    payload.issues.push({
      origin: getSizableOrigin(input),
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinSize = /* @__PURE__ */ $constructor("$ZodCheckMinSize", (inst, def) => {
  var _a3;
  $ZodCheck.init(inst, def);
  (_a3 = inst._zod.def).when ?? (_a3.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.size !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const curr = inst2._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst2._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const size = input.size;
    if (size >= def.minimum)
      return;
    payload.issues.push({
      origin: getSizableOrigin(input),
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckSizeEquals = /* @__PURE__ */ $constructor("$ZodCheckSizeEquals", (inst, def) => {
  var _a3;
  $ZodCheck.init(inst, def);
  (_a3 = inst._zod.def).when ?? (_a3.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.size !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.minimum = def.size;
    bag.maximum = def.size;
    bag.size = def.size;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const size = input.size;
    if (size === def.size)
      return;
    const tooBig = size > def.size;
    payload.issues.push({
      origin: getSizableOrigin(input),
      ...tooBig ? { code: "too_big", maximum: def.size } : { code: "too_small", minimum: def.size },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a3;
  $ZodCheck.init(inst, def);
  (_a3 = inst._zod.def).when ?? (_a3.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const curr = inst2._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst2._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a3;
  $ZodCheck.init(inst, def);
  (_a3 = inst._zod.def).when ?? (_a3.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const curr = inst2._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst2._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a3;
  $ZodCheck.init(inst, def);
  (_a3 = inst._zod.def).when ?? (_a3.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== void 0;
  });
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a3, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a3 = inst._zod).check ?? (_a3.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {
    });
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst2) => {
    const bag = inst2._zod.bag;
    bag.patterns ?? (bag.patterns = /* @__PURE__ */ new Set());
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function handleCheckPropertyResult(result, payload, property) {
  if (result.issues.length) {
    payload.issues.push(...prefixIssues(property, result.issues));
  }
}
var $ZodCheckProperty = /* @__PURE__ */ $constructor("$ZodCheckProperty", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    const result = def.schema._zod.run({
      value: payload.value[def.property],
      issues: []
    }, {});
    if (result instanceof Promise) {
      return result.then((result2) => handleCheckPropertyResult(result2, payload, def.property));
    }
    handleCheckPropertyResult(result, payload, def.property);
    return;
  };
});
var $ZodCheckMimeType = /* @__PURE__ */ $constructor("$ZodCheckMimeType", (inst, def) => {
  $ZodCheck.init(inst, def);
  const mimeSet = new Set(def.mime);
  inst._zod.onattach.push((inst2) => {
    inst2._zod.bag.mime = def.mime;
  });
  inst._zod.check = (payload) => {
    if (mimeSet.has(payload.value.type))
      return;
    payload.issues.push({
      code: "invalid_value",
      values: def.mime,
      input: payload.value.type,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/doc.js
var Doc = class {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split("\n").filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join("\n"));
  }
};

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 4,
  patch: 3
};

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a3;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a3 = inst._zod).deferred ?? (_a3.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks2, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks2) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError();
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError();
        return checkResult.then((checkResult2) => inst._zod.parse(checkResult2, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary2) => {
            return handleCanaryResult(canary2, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError();
        return result.then((result2) => runChecks(result2, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  defineLazy(inst, "~standard", () => ({
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  }));
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_2) {
      }
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === void 0)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      if (!def.normalize && def.protocol?.source === httpProtocol.source) {
        if (!/^https?:\/\//i.test(trimmed)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
      }
      const url2 = new URL(trimmed);
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url2.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url2.protocol.endsWith(":") ? url2.protocol.slice(0, -1) : url2.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.normalize) {
        payload.value = url2.href;
      } else {
        payload.value = trimmed;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv6`;
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodMAC = /* @__PURE__ */ $constructor("$ZodMAC", (inst, def) => {
  def.pattern ?? (def.pattern = mac(def.delimiter));
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `mac`;
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const parts = payload.value.split("/");
    try {
      if (parts.length !== 2)
        throw new Error();
      const [address, prefix] = parts;
      if (!prefix)
        throw new Error();
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error();
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error();
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64";
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base643 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base643.padEnd(Math.ceil(base643.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64url";
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCustomStringFormat = /* @__PURE__ */ $constructor("$ZodCustomStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (def.fn(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: def.format,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {
      }
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : void 0 : void 0;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {
      }
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodBigInt = /* @__PURE__ */ $constructor("$ZodBigInt", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = bigint;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = BigInt(payload.value);
      } catch (_) {
      }
    if (typeof payload.value === "bigint")
      return payload;
    payload.issues.push({
      expected: "bigint",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodBigIntFormat = /* @__PURE__ */ $constructor("$ZodBigIntFormat", (inst, def) => {
  $ZodCheckBigIntFormat.init(inst, def);
  $ZodBigInt.init(inst, def);
});
var $ZodSymbol = /* @__PURE__ */ $constructor("$ZodSymbol", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (typeof input === "symbol")
      return payload;
    payload.issues.push({
      expected: "symbol",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUndefined = /* @__PURE__ */ $constructor("$ZodUndefined", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = _undefined;
  inst._zod.values = /* @__PURE__ */ new Set([void 0]);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (typeof input === "undefined")
      return payload;
    payload.issues.push({
      expected: "undefined",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = _null;
  inst._zod.values = /* @__PURE__ */ new Set([null]);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (input === null)
      return payload;
    payload.issues.push({
      expected: "null",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodAny = /* @__PURE__ */ $constructor("$ZodAny", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodVoid = /* @__PURE__ */ $constructor("$ZodVoid", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (typeof input === "undefined")
      return payload;
    payload.issues.push({
      expected: "void",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodDate = /* @__PURE__ */ $constructor("$ZodDate", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce) {
      try {
        payload.value = new Date(payload.value);
      } catch (_err) {
      }
    }
    const input = payload.value;
    const isDate = input instanceof Date;
    const isValidDate = isDate && !Number.isNaN(input.getTime());
    if (isValidDate)
      return payload;
    payload.issues.push({
      expected: "date",
      code: "invalid_type",
      input,
      ...isDate ? { received: "Invalid Date" } : {},
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0; i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result2) => handleArrayResult(result2, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
  const isPresent = key in input;
  if (result.issues.length) {
    if (isOptionalIn && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && !isOptionalIn) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [key]
      });
    }
    return;
  }
  if (result.value === void 0) {
    if (isPresent) {
      final.value[key] = void 0;
    }
  } else {
    final.value[key] = result.value;
  }
}
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  for (const k of keys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    keys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const isOptionalIn = _catchall.optin === "optional";
  const isOptionalOut = _catchall.optout === "optional";
  for (const key in input) {
    if (key === "__proto__")
      continue;
    if (keySet.has(key))
      continue;
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r2) => handlePropertyResult(r2, payload, key, input, isOptionalIn, isOptionalOut)));
    } else {
      handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  if (!desc?.get) {
    const sh = def.shape;
    Object.defineProperty(def, "shape", {
      get: () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", {
          value: newSh
        });
        return newSh;
      }
    });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = /* @__PURE__ */ new Set());
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = {};
    const proms = [];
    const shape = value.shape;
    for (const key of value.keys) {
      const el = shape[key];
      const isOptionalIn = el._zod.optin === "optional";
      const isOptionalOut = el._zod.optout === "optional";
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r2) => handlePropertyResult(r2, payload, key, input, isOptionalIn, isOptionalOut)));
      } else {
        handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = /* @__PURE__ */ Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {};`);
    for (const key of normalized.keys) {
      const id = ids[key];
      const k = esc(key);
      const schema = shape[key];
      const isOptionalIn = schema?._zod?.optin === "optional";
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(key)};`);
      if (isOptionalIn && isOptionalOut) {
        doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : void 0);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return void 0;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return void 0;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results2) => {
      return handleUnionResults(results2, payload, inst, ctx);
    });
  };
});
function handleExclusiveUnionResults(results, final, inst, ctx) {
  const successes = results.filter((r) => r.issues.length === 0);
  if (successes.length === 1) {
    final.value = successes[0].value;
    return final;
  }
  if (successes.length === 0) {
    final.issues.push({
      code: "invalid_union",
      input: final.value,
      inst,
      errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
    });
  } else {
    final.issues.push({
      code: "invalid_union",
      input: final.value,
      inst,
      errors: [],
      inclusive: false
    });
  }
  return final;
}
var $ZodXor = /* @__PURE__ */ $constructor("$ZodXor", (inst, def) => {
  $ZodUnion.init(inst, def);
  def.inclusive = false;
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        results.push(result);
      }
    }
    if (!async)
      return handleExclusiveUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results2) => {
      return handleExclusiveUnionResults(results2, payload, inst, ctx);
    });
  };
});
var $ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("$ZodDiscriminatedUnion", (inst, def) => {
  def.inclusive = false;
  $ZodUnion.init(inst, def);
  const _super = inst._zod.parse;
  defineLazy(inst._zod, "propValues", () => {
    const propValues = {};
    for (const option of def.options) {
      const pv = option._zod.propValues;
      if (!pv || Object.keys(pv).length === 0)
        throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(option)}"`);
      for (const [k, v] of Object.entries(pv)) {
        if (!propValues[k])
          propValues[k] = /* @__PURE__ */ new Set();
        for (const val of v) {
          propValues[k].add(val);
        }
      }
    }
    return propValues;
  });
  const disc = cached(() => {
    const opts = def.options;
    const map2 = /* @__PURE__ */ new Map();
    for (const o of opts) {
      const values = o._zod.propValues?.[def.discriminator];
      if (!values || values.size === 0)
        throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(o)}"`);
      for (const v of values) {
        if (map2.has(v)) {
          throw new Error(`Duplicate discriminator value "${String(v)}"`);
        }
        map2.set(v, o);
      }
    }
    return map2;
  });
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isObject(input)) {
      payload.issues.push({
        code: "invalid_type",
        expected: "object",
        input,
        inst
      });
      return payload;
    }
    const opt = disc.value.get(input?.[def.discriminator]);
    if (opt) {
      return opt._zod.run(payload, ctx);
    }
    if (def.unionFallback || ctx.direction === "backward") {
      return _super(payload, ctx);
    }
    payload.issues.push({
      code: "invalid_union",
      errors: [],
      note: "No matching discriminator",
      discriminator: def.discriminator,
      options: Array.from(disc.value.keys()),
      input,
      path: [def.discriminator],
      inst
    });
    return payload;
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left2, right2]) => {
        return handleIntersectionResults(payload, left2, right2);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0; index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = /* @__PURE__ */ new Map();
  let unrecIssue;
  for (const iss of left.issues) {
    if (iss.code === "unrecognized_keys") {
      unrecIssue ?? (unrecIssue = iss);
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).l = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  for (const iss of right.issues) {
    if (iss.code === "unrecognized_keys") {
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).r = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length && unrecIssue) {
    result.issues.push({ ...unrecIssue, keys: bothKeys });
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodTuple = /* @__PURE__ */ $constructor("$ZodTuple", (inst, def) => {
  $ZodType.init(inst, def);
  const items = def.items;
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        input,
        inst,
        expected: "tuple",
        code: "invalid_type"
      });
      return payload;
    }
    payload.value = [];
    const proms = [];
    const optinStart = getTupleOptStart(items, "optin");
    const optoutStart = getTupleOptStart(items, "optout");
    if (!def.rest) {
      if (input.length < optinStart) {
        payload.issues.push({
          code: "too_small",
          minimum: optinStart,
          inclusive: true,
          input,
          inst,
          origin: "array"
        });
        return payload;
      }
      if (input.length > items.length) {
        payload.issues.push({
          code: "too_big",
          maximum: items.length,
          inclusive: true,
          input,
          inst,
          origin: "array"
        });
      }
    }
    const itemResults = new Array(items.length);
    for (let i = 0; i < items.length; i++) {
      const r = items[i]._zod.run({ value: input[i], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((rr) => {
          itemResults[i] = rr;
        }));
      } else {
        itemResults[i] = r;
      }
    }
    if (def.rest) {
      let i = items.length - 1;
      const rest = input.slice(items.length);
      for (const el of rest) {
        i++;
        const result = def.rest._zod.run({ value: el, issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((r) => handleTupleResult(r, payload, i)));
        } else {
          handleTupleResult(result, payload, i);
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => handleTupleResults(itemResults, payload, items, input, optoutStart));
    }
    return handleTupleResults(itemResults, payload, items, input, optoutStart);
  };
});
function getTupleOptStart(items, key) {
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i]._zod[key] !== "optional")
      return i + 1;
  }
  return 0;
}
function handleTupleResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
function handleTupleResults(itemResults, final, items, input, optoutStart) {
  for (let i = 0; i < items.length; i++) {
    const r = itemResults[i];
    const isPresent = i < input.length;
    if (r.issues.length) {
      if (!isPresent && i >= optoutStart) {
        final.value.length = i;
        break;
      }
      final.issues.push(...prefixIssues(i, r.issues));
    }
    final.value[i] = r.value;
  }
  for (let i = final.value.length - 1; i >= input.length; i--) {
    if (items[i]._zod.optout === "optional" && final.value[i] === void 0) {
      final.value.length = i;
    } else {
      break;
    }
  }
  return final;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values) {
      payload.value = {};
      const recordKeys = /* @__PURE__ */ new Set();
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result2) => {
              if (result2.issues.length) {
                payload.issues.push(...prefixIssues(key, result2.issues));
              }
              payload.value[outKey] = result2.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          unrecognized = unrecognized ?? [];
          unrecognized.push(key);
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized
        });
      }
    } else {
      payload.value = {};
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result2) => {
            if (result2.issues.length) {
              payload.issues.push(...prefixIssues(key, result2.issues));
            }
            payload.value[keyResult.value] = result2.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[keyResult.value] = result.value;
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodMap = /* @__PURE__ */ $constructor("$ZodMap", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!(input instanceof Map)) {
      payload.issues.push({
        expected: "map",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    payload.value = /* @__PURE__ */ new Map();
    for (const [key, value] of input) {
      const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
      const valueResult = def.valueType._zod.run({ value, issues: [] }, ctx);
      if (keyResult instanceof Promise || valueResult instanceof Promise) {
        proms.push(Promise.all([keyResult, valueResult]).then(([keyResult2, valueResult2]) => {
          handleMapResult(keyResult2, valueResult2, payload, key, input, inst, ctx);
        }));
      } else {
        handleMapResult(keyResult, valueResult, payload, key, input, inst, ctx);
      }
    }
    if (proms.length)
      return Promise.all(proms).then(() => payload);
    return payload;
  };
});
function handleMapResult(keyResult, valueResult, final, key, input, inst, ctx) {
  if (keyResult.issues.length) {
    if (propertyKeyTypes.has(typeof key)) {
      final.issues.push(...prefixIssues(key, keyResult.issues));
    } else {
      final.issues.push({
        code: "invalid_key",
        origin: "map",
        input,
        inst,
        issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config()))
      });
    }
  }
  if (valueResult.issues.length) {
    if (propertyKeyTypes.has(typeof key)) {
      final.issues.push(...prefixIssues(key, valueResult.issues));
    } else {
      final.issues.push({
        origin: "map",
        code: "invalid_element",
        input,
        inst,
        key,
        issues: valueResult.issues.map((iss) => finalizeIssue(iss, ctx, config()))
      });
    }
  }
  final.value.set(keyResult.value, valueResult.value);
}
var $ZodSet = /* @__PURE__ */ $constructor("$ZodSet", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!(input instanceof Set)) {
      payload.issues.push({
        input,
        inst,
        expected: "set",
        code: "invalid_type"
      });
      return payload;
    }
    const proms = [];
    payload.value = /* @__PURE__ */ new Set();
    for (const item of input) {
      const result = def.valueType._zod.run({ value: item, issues: [] }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result2) => handleSetResult(result2, payload)));
      } else
        handleSetResult(result, payload);
    }
    if (proms.length)
      return Promise.all(proms).then(() => payload);
    return payload;
  };
});
function handleSetResult(result, final) {
  if (result.issues.length) {
    final.issues.push(...result.issues);
  }
  final.value.add(result.value);
}
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
  $ZodType.init(inst, def);
  if (def.values.length === 0) {
    throw new Error("Cannot create literal schema with no valid values");
  }
  const values = new Set(def.values);
  inst._zod.values = values;
  inst._zod.pattern = new RegExp(`^(${def.values.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (values.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values: def.values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodFile = /* @__PURE__ */ $constructor("$ZodFile", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (input instanceof File)
      return payload;
    payload.issues.push({
      expected: "file",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output2) => {
        payload.value = output2;
        payload.fallback = true;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError();
    }
    payload.value = _out;
    payload.fallback = true;
    return payload;
  };
});
function handleOptionalResult(result, input) {
  if (input === void 0 && (result.issues.length || result.fallback)) {
    return { issues: [], value: void 0 };
  }
  return result;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? /* @__PURE__ */ new Set([...def.innerType._zod.values, void 0]) : void 0;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      const input = payload.value;
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise)
        return result.then((r) => handleOptionalResult(r, input));
      return handleOptionalResult(result, input);
    }
    if (payload.value === void 0) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? /* @__PURE__ */ new Set([...def.innerType._zod.values, null]) : void 0;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === void 0) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result2) => handleDefaultResult(result2, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === void 0) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === void 0) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result2) => handleNonOptionalResult(result2, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === void 0) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodSuccess = /* @__PURE__ */ $constructor("$ZodSuccess", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError("ZodSuccess");
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result2) => {
        payload.value = result2.issues.length === 0;
        return payload;
      });
    }
    payload.value = result.issues.length === 0;
    return payload;
  };
});
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result2) => {
        payload.value = result2.value;
        if (result2.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result2.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
          payload.fallback = true;
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
      payload.fallback = true;
    }
    return payload;
  };
});
var $ZodNaN = /* @__PURE__ */ $constructor("$ZodNaN", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    if (typeof payload.value !== "number" || !Number.isNaN(payload.value)) {
      payload.issues.push({
        input: payload.value,
        inst,
        expected: "nan",
        code: "invalid_type"
      });
      return payload;
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right2) => handlePipeResult(right2, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left2) => handlePipeResult(left2, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues, fallback: left.fallback }, ctx);
}
var $ZodCodec = /* @__PURE__ */ $constructor("$ZodCodec", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    const direction = ctx.direction || "forward";
    if (direction === "forward") {
      const left = def.in._zod.run(payload, ctx);
      if (left instanceof Promise) {
        return left.then((left2) => handleCodecAResult(left2, def, ctx));
      }
      return handleCodecAResult(left, def, ctx);
    } else {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right2) => handleCodecAResult(right2, def, ctx));
      }
      return handleCodecAResult(right, def, ctx);
    }
  };
});
function handleCodecAResult(result, def, ctx) {
  if (result.issues.length) {
    result.aborted = true;
    return result;
  }
  const direction = ctx.direction || "forward";
  if (direction === "forward") {
    const transformed = def.transform(result.value, result);
    if (transformed instanceof Promise) {
      return transformed.then((value) => handleCodecTxResult(result, value, def.out, ctx));
    }
    return handleCodecTxResult(result, transformed, def.out, ctx);
  } else {
    const transformed = def.reverseTransform(result.value, result);
    if (transformed instanceof Promise) {
      return transformed.then((value) => handleCodecTxResult(result, value, def.in, ctx));
    }
    return handleCodecTxResult(result, transformed, def.in, ctx);
  }
}
function handleCodecTxResult(left, value, nextSchema, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return nextSchema._zod.run({ value, issues: left.issues }, ctx);
}
var $ZodPreprocess = /* @__PURE__ */ $constructor("$ZodPreprocess", (inst, def) => {
  $ZodPipe.init(inst, def);
});
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
  defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodTemplateLiteral = /* @__PURE__ */ $constructor("$ZodTemplateLiteral", (inst, def) => {
  $ZodType.init(inst, def);
  const regexParts = [];
  for (const part of def.parts) {
    if (typeof part === "object" && part !== null) {
      if (!part._zod.pattern) {
        throw new Error(`Invalid template literal part, no pattern found: ${[...part._zod.traits].shift()}`);
      }
      const source = part._zod.pattern instanceof RegExp ? part._zod.pattern.source : part._zod.pattern;
      if (!source)
        throw new Error(`Invalid template literal part: ${part._zod.traits}`);
      const start = source.startsWith("^") ? 1 : 0;
      const end = source.endsWith("$") ? source.length - 1 : source.length;
      regexParts.push(source.slice(start, end));
    } else if (part === null || primitiveTypes.has(typeof part)) {
      regexParts.push(escapeRegex(`${part}`));
    } else {
      throw new Error(`Invalid template literal part: ${part}`);
    }
  }
  inst._zod.pattern = new RegExp(`^${regexParts.join("")}$`);
  inst._zod.parse = (payload, _ctx) => {
    if (typeof payload.value !== "string") {
      payload.issues.push({
        input: payload.value,
        inst,
        expected: "string",
        code: "invalid_type"
      });
      return payload;
    }
    inst._zod.pattern.lastIndex = 0;
    if (!inst._zod.pattern.test(payload.value)) {
      payload.issues.push({
        input: payload.value,
        inst,
        code: "invalid_format",
        format: def.format ?? "template_literal",
        pattern: inst._zod.pattern.source
      });
      return payload;
    }
    return payload;
  };
});
var $ZodFunction = /* @__PURE__ */ $constructor("$ZodFunction", (inst, def) => {
  $ZodType.init(inst, def);
  inst._def = def;
  inst._zod.def = def;
  inst.implement = (func) => {
    if (typeof func !== "function") {
      throw new Error("implement() must be called with a function");
    }
    return function(...args) {
      const parsedArgs = inst._def.input ? parse(inst._def.input, args) : args;
      const result = Reflect.apply(func, this, parsedArgs);
      if (inst._def.output) {
        return parse(inst._def.output, result);
      }
      return result;
    };
  };
  inst.implementAsync = (func) => {
    if (typeof func !== "function") {
      throw new Error("implementAsync() must be called with a function");
    }
    return async function(...args) {
      const parsedArgs = inst._def.input ? await parseAsync(inst._def.input, args) : args;
      const result = await Reflect.apply(func, this, parsedArgs);
      if (inst._def.output) {
        return await parseAsync(inst._def.output, result);
      }
      return result;
    };
  };
  inst._zod.parse = (payload, _ctx) => {
    if (typeof payload.value !== "function") {
      payload.issues.push({
        code: "invalid_type",
        expected: "function",
        input: payload.value,
        inst
      });
      return payload;
    }
    const hasPromiseOutput = inst._def.output && inst._def.output._zod.def.type === "promise";
    if (hasPromiseOutput) {
      payload.value = inst.implementAsync(payload.value);
    } else {
      payload.value = inst.implement(payload.value);
    }
    return payload;
  };
  inst.input = (...args) => {
    const F = inst.constructor;
    if (Array.isArray(args[0])) {
      return new F({
        type: "function",
        input: new $ZodTuple({
          type: "tuple",
          items: args[0],
          rest: args[1]
        }),
        output: inst._def.output
      });
    }
    return new F({
      type: "function",
      input: args[0],
      output: inst._def.output
    });
  };
  inst.output = (output) => {
    const F = inst.constructor;
    return new F({
      type: "function",
      input: inst._def.input,
      output
    });
  };
  return inst;
});
var $ZodPromise = /* @__PURE__ */ $constructor("$ZodPromise", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    return Promise.resolve(payload.value).then((inner) => def.innerType._zod.run({ value: inner, issues: [] }, ctx));
  };
});
var $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "innerType", () => {
    const d = def;
    if (!d._cachedInner)
      d._cachedInner = def.getter();
    return d._cachedInner;
  });
  defineLazy(inst._zod, "pattern", () => inst._zod.innerType?._zod?.pattern);
  defineLazy(inst._zod, "propValues", () => inst._zod.innerType?._zod?.propValues);
  defineLazy(inst._zod, "optin", () => inst._zod.innerType?._zod?.optin ?? void 0);
  defineLazy(inst._zod, "optout", () => inst._zod.innerType?._zod?.optout ?? void 0);
  inst._zod.parse = (payload, ctx) => {
    const inner = inst._zod.innerType;
    return inner._zod.run(payload, ctx);
  };
});
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r2) => handleRefineResult(r2, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      // incorporates params.error into issue reporting
      path: [...inst._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !inst._zod.def.abort
      // params: inst._zod.def.params,
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/index.js
var locales_exports = {};
__export(locales_exports, {
  ar: () => ar_default,
  az: () => az_default,
  be: () => be_default,
  bg: () => bg_default,
  ca: () => ca_default,
  cs: () => cs_default,
  da: () => da_default,
  de: () => de_default,
  el: () => el_default,
  en: () => en_default,
  eo: () => eo_default,
  es: () => es_default,
  fa: () => fa_default,
  fi: () => fi_default,
  fr: () => fr_default,
  frCA: () => fr_CA_default,
  he: () => he_default,
  hr: () => hr_default,
  hu: () => hu_default,
  hy: () => hy_default,
  id: () => id_default,
  is: () => is_default,
  it: () => it_default,
  ja: () => ja_default,
  ka: () => ka_default,
  kh: () => kh_default,
  km: () => km_default,
  ko: () => ko_default,
  lt: () => lt_default,
  mk: () => mk_default,
  ms: () => ms_default,
  nl: () => nl_default,
  no: () => no_default,
  ota: () => ota_default,
  pl: () => pl_default,
  ps: () => ps_default,
  pt: () => pt_default,
  ro: () => ro_default,
  ru: () => ru_default,
  sl: () => sl_default,
  sv: () => sv_default,
  ta: () => ta_default,
  th: () => th_default,
  tr: () => tr_default,
  ua: () => ua_default,
  uk: () => uk_default,
  ur: () => ur_default,
  uz: () => uz_default,
  vi: () => vi_default,
  yo: () => yo_default,
  zhCN: () => zh_CN_default,
  zhTW: () => zh_TW_default
});

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ar.js
var error = () => {
  const Sizable = {
    string: { unit: "\u062D\u0631\u0641", verb: "\u0623\u0646 \u064A\u062D\u0648\u064A" },
    file: { unit: "\u0628\u0627\u064A\u062A", verb: "\u0623\u0646 \u064A\u062D\u0648\u064A" },
    array: { unit: "\u0639\u0646\u0635\u0631", verb: "\u0623\u0646 \u064A\u062D\u0648\u064A" },
    set: { unit: "\u0639\u0646\u0635\u0631", verb: "\u0623\u0646 \u064A\u062D\u0648\u064A" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0645\u062F\u062E\u0644",
    email: "\u0628\u0631\u064A\u062F \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A",
    url: "\u0631\u0627\u0628\u0637",
    emoji: "\u0625\u064A\u0645\u0648\u062C\u064A",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "\u062A\u0627\u0631\u064A\u062E \u0648\u0648\u0642\u062A \u0628\u0645\u0639\u064A\u0627\u0631 ISO",
    date: "\u062A\u0627\u0631\u064A\u062E \u0628\u0645\u0639\u064A\u0627\u0631 ISO",
    time: "\u0648\u0642\u062A \u0628\u0645\u0639\u064A\u0627\u0631 ISO",
    duration: "\u0645\u062F\u0629 \u0628\u0645\u0639\u064A\u0627\u0631 ISO",
    ipv4: "\u0639\u0646\u0648\u0627\u0646 IPv4",
    ipv6: "\u0639\u0646\u0648\u0627\u0646 IPv6",
    cidrv4: "\u0645\u062F\u0649 \u0639\u0646\u0627\u0648\u064A\u0646 \u0628\u0635\u064A\u063A\u0629 IPv4",
    cidrv6: "\u0645\u062F\u0649 \u0639\u0646\u0627\u0648\u064A\u0646 \u0628\u0635\u064A\u063A\u0629 IPv6",
    base64: "\u0646\u064E\u0635 \u0628\u062A\u0631\u0645\u064A\u0632 base64-encoded",
    base64url: "\u0646\u064E\u0635 \u0628\u062A\u0631\u0645\u064A\u0632 base64url-encoded",
    json_string: "\u0646\u064E\u0635 \u0639\u0644\u0649 \u0647\u064A\u0626\u0629 JSON",
    e164: "\u0631\u0642\u0645 \u0647\u0627\u062A\u0641 \u0628\u0645\u0639\u064A\u0627\u0631 E.164",
    jwt: "JWT",
    template_literal: "\u0645\u062F\u062E\u0644"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u0645\u062F\u062E\u0644\u0627\u062A \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644\u0629: \u064A\u0641\u062A\u0631\u0636 \u0625\u062F\u062E\u0627\u0644 instanceof ${issue2.expected}\u060C \u0648\u0644\u0643\u0646 \u062A\u0645 \u0625\u062F\u062E\u0627\u0644 ${received}`;
        }
        return `\u0645\u062F\u062E\u0644\u0627\u062A \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644\u0629: \u064A\u0641\u062A\u0631\u0636 \u0625\u062F\u062E\u0627\u0644 ${expected}\u060C \u0648\u0644\u0643\u0646 \u062A\u0645 \u0625\u062F\u062E\u0627\u0644 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u0645\u062F\u062E\u0644\u0627\u062A \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644\u0629: \u064A\u0641\u062A\u0631\u0636 \u0625\u062F\u062E\u0627\u0644 ${stringifyPrimitive(issue2.values[0])}`;
        return `\u0627\u062E\u062A\u064A\u0627\u0631 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062A\u0648\u0642\u0639 \u0627\u0646\u062A\u0642\u0627\u0621 \u0623\u062D\u062F \u0647\u0630\u0647 \u0627\u0644\u062E\u064A\u0627\u0631\u0627\u062A: ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return ` \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0644\u0627\u0632\u0645: \u064A\u0641\u062A\u0631\u0636 \u0623\u0646 \u062A\u0643\u0648\u0646 ${issue2.origin ?? "\u0627\u0644\u0642\u064A\u0645\u0629"} ${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "\u0639\u0646\u0635\u0631"}`;
        return `\u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0644\u0627\u0632\u0645: \u064A\u0641\u062A\u0631\u0636 \u0623\u0646 \u062A\u0643\u0648\u0646 ${issue2.origin ?? "\u0627\u0644\u0642\u064A\u0645\u0629"} ${adj} ${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0623\u0635\u063A\u0631 \u0645\u0646 \u0627\u0644\u0644\u0627\u0632\u0645: \u064A\u0641\u062A\u0631\u0636 \u0644\u0640 ${issue2.origin} \u0623\u0646 \u064A\u0643\u0648\u0646 ${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u0623\u0635\u063A\u0631 \u0645\u0646 \u0627\u0644\u0644\u0627\u0632\u0645: \u064A\u0641\u062A\u0631\u0636 \u0644\u0640 ${issue2.origin} \u0623\u0646 \u064A\u0643\u0648\u0646 ${adj} ${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u0646\u064E\u0635 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0628\u062F\u0623 \u0628\u0640 "${issue2.prefix}"`;
        if (_issue.format === "ends_with")
          return `\u0646\u064E\u0635 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0646\u062A\u0647\u064A \u0628\u0640 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u0646\u064E\u0635 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u062A\u0636\u0645\u0651\u064E\u0646 "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u0646\u064E\u0635 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0637\u0627\u0628\u0642 \u0627\u0644\u0646\u0645\u0637 ${_issue.pattern}`;
        return `${FormatDictionary[_issue.format] ?? issue2.format} \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644`;
      }
      case "not_multiple_of":
        return `\u0631\u0642\u0645 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644: \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u0646 \u0645\u0636\u0627\u0639\u0641\u0627\u062A ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\u0645\u0639\u0631\u0641${issue2.keys.length > 1 ? "\u0627\u062A" : ""} \u063A\u0631\u064A\u0628${issue2.keys.length > 1 ? "\u0629" : ""}: ${joinValues(issue2.keys, "\u060C ")}`;
      case "invalid_key":
        return `\u0645\u0639\u0631\u0641 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644 \u0641\u064A ${issue2.origin}`;
      case "invalid_union":
        return "\u0645\u062F\u062E\u0644 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644";
      case "invalid_element":
        return `\u0645\u062F\u062E\u0644 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644 \u0641\u064A ${issue2.origin}`;
      default:
        return "\u0645\u062F\u062E\u0644 \u063A\u064A\u0631 \u0645\u0642\u0628\u0648\u0644";
    }
  };
};
function ar_default() {
  return {
    localeError: error()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/az.js
var error2 = () => {
  const Sizable = {
    string: { unit: "simvol", verb: "olmal\u0131d\u0131r" },
    file: { unit: "bayt", verb: "olmal\u0131d\u0131r" },
    array: { unit: "element", verb: "olmal\u0131d\u0131r" },
    set: { unit: "element", verb: "olmal\u0131d\u0131r" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "email address",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datetime",
    date: "ISO date",
    time: "ISO time",
    duration: "ISO duration",
    ipv4: "IPv4 address",
    ipv6: "IPv6 address",
    cidrv4: "IPv4 range",
    cidrv6: "IPv6 range",
    base64: "base64-encoded string",
    base64url: "base64url-encoded string",
    json_string: "JSON string",
    e164: "E.164 number",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Yanl\u0131\u015F d\u0259y\u0259r: g\xF6zl\u0259nil\u0259n instanceof ${issue2.expected}, daxil olan ${received}`;
        }
        return `Yanl\u0131\u015F d\u0259y\u0259r: g\xF6zl\u0259nil\u0259n ${expected}, daxil olan ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Yanl\u0131\u015F d\u0259y\u0259r: g\xF6zl\u0259nil\u0259n ${stringifyPrimitive(issue2.values[0])}`;
        return `Yanl\u0131\u015F se\xE7im: a\u015Fa\u011F\u0131dak\u0131lardan biri olmal\u0131d\u0131r: ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\xC7ox b\xF6y\xFCk: g\xF6zl\u0259nil\u0259n ${issue2.origin ?? "d\u0259y\u0259r"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "element"}`;
        return `\xC7ox b\xF6y\xFCk: g\xF6zl\u0259nil\u0259n ${issue2.origin ?? "d\u0259y\u0259r"} ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\xC7ox ki\xE7ik: g\xF6zl\u0259nil\u0259n ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        return `\xC7ox ki\xE7ik: g\xF6zl\u0259nil\u0259n ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Yanl\u0131\u015F m\u0259tn: "${_issue.prefix}" il\u0259 ba\u015Flamal\u0131d\u0131r`;
        if (_issue.format === "ends_with")
          return `Yanl\u0131\u015F m\u0259tn: "${_issue.suffix}" il\u0259 bitm\u0259lidir`;
        if (_issue.format === "includes")
          return `Yanl\u0131\u015F m\u0259tn: "${_issue.includes}" daxil olmal\u0131d\u0131r`;
        if (_issue.format === "regex")
          return `Yanl\u0131\u015F m\u0259tn: ${_issue.pattern} \u015Fablonuna uy\u011Fun olmal\u0131d\u0131r`;
        return `Yanl\u0131\u015F ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Yanl\u0131\u015F \u0259d\u0259d: ${issue2.divisor} il\u0259 b\xF6l\xFCn\u0259 bil\u0259n olmal\u0131d\u0131r`;
      case "unrecognized_keys":
        return `Tan\u0131nmayan a\xE7ar${issue2.keys.length > 1 ? "lar" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `${issue2.origin} daxilind\u0259 yanl\u0131\u015F a\xE7ar`;
      case "invalid_union":
        return "Yanl\u0131\u015F d\u0259y\u0259r";
      case "invalid_element":
        return `${issue2.origin} daxilind\u0259 yanl\u0131\u015F d\u0259y\u0259r`;
      default:
        return `Yanl\u0131\u015F d\u0259y\u0259r`;
    }
  };
};
function az_default() {
  return {
    localeError: error2()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/be.js
function getBelarusianPlural(count, one, few, many) {
  const absCount = Math.abs(count);
  const lastDigit = absCount % 10;
  const lastTwoDigits = absCount % 100;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 19) {
    return many;
  }
  if (lastDigit === 1) {
    return one;
  }
  if (lastDigit >= 2 && lastDigit <= 4) {
    return few;
  }
  return many;
}
var error3 = () => {
  const Sizable = {
    string: {
      unit: {
        one: "\u0441\u0456\u043C\u0432\u0430\u043B",
        few: "\u0441\u0456\u043C\u0432\u0430\u043B\u044B",
        many: "\u0441\u0456\u043C\u0432\u0430\u043B\u0430\u045E"
      },
      verb: "\u043C\u0435\u0446\u044C"
    },
    array: {
      unit: {
        one: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442",
        few: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u044B",
        many: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430\u045E"
      },
      verb: "\u043C\u0435\u0446\u044C"
    },
    set: {
      unit: {
        one: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442",
        few: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u044B",
        many: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430\u045E"
      },
      verb: "\u043C\u0435\u0446\u044C"
    },
    file: {
      unit: {
        one: "\u0431\u0430\u0439\u0442",
        few: "\u0431\u0430\u0439\u0442\u044B",
        many: "\u0431\u0430\u0439\u0442\u0430\u045E"
      },
      verb: "\u043C\u0435\u0446\u044C"
    }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0443\u0432\u043E\u0434",
    email: "email \u0430\u0434\u0440\u0430\u0441",
    url: "URL",
    emoji: "\u044D\u043C\u043E\u0434\u0437\u0456",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \u0434\u0430\u0442\u0430 \u0456 \u0447\u0430\u0441",
    date: "ISO \u0434\u0430\u0442\u0430",
    time: "ISO \u0447\u0430\u0441",
    duration: "ISO \u043F\u0440\u0430\u0446\u044F\u0433\u043B\u0430\u0441\u0446\u044C",
    ipv4: "IPv4 \u0430\u0434\u0440\u0430\u0441",
    ipv6: "IPv6 \u0430\u0434\u0440\u0430\u0441",
    cidrv4: "IPv4 \u0434\u044B\u044F\u043F\u0430\u0437\u043E\u043D",
    cidrv6: "IPv6 \u0434\u044B\u044F\u043F\u0430\u0437\u043E\u043D",
    base64: "\u0440\u0430\u0434\u043E\u043A \u0443 \u0444\u0430\u0440\u043C\u0430\u0446\u0435 base64",
    base64url: "\u0440\u0430\u0434\u043E\u043A \u0443 \u0444\u0430\u0440\u043C\u0430\u0446\u0435 base64url",
    json_string: "JSON \u0440\u0430\u0434\u043E\u043A",
    e164: "\u043D\u0443\u043C\u0430\u0440 E.164",
    jwt: "JWT",
    template_literal: "\u0443\u0432\u043E\u0434"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u043B\u0456\u043A",
    array: "\u043C\u0430\u0441\u0456\u045E"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434: \u0447\u0430\u043A\u0430\u045E\u0441\u044F instanceof ${issue2.expected}, \u0430\u0442\u0440\u044B\u043C\u0430\u043D\u0430 ${received}`;
        }
        return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434: \u0447\u0430\u043A\u0430\u045E\u0441\u044F ${expected}, \u0430\u0442\u0440\u044B\u043C\u0430\u043D\u0430 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F ${stringifyPrimitive(issue2.values[0])}`;
        return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0432\u0430\u0440\u044B\u044F\u043D\u0442: \u0447\u0430\u043A\u0430\u045E\u0441\u044F \u0430\u0434\u0437\u0456\u043D \u0437 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          const maxValue = Number(issue2.maximum);
          const unit = getBelarusianPlural(maxValue, sizing.unit.one, sizing.unit.few, sizing.unit.many);
          return `\u0417\u0430\u043D\u0430\u0434\u0442\u0430 \u0432\u044F\u043B\u0456\u043A\u0456: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F, \u0448\u0442\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u044D\u043D\u043D\u0435"} \u043F\u0430\u0432\u0456\u043D\u043D\u0430 ${sizing.verb} ${adj}${issue2.maximum.toString()} ${unit}`;
        }
        return `\u0417\u0430\u043D\u0430\u0434\u0442\u0430 \u0432\u044F\u043B\u0456\u043A\u0456: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F, \u0448\u0442\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u044D\u043D\u043D\u0435"} \u043F\u0430\u0432\u0456\u043D\u043D\u0430 \u0431\u044B\u0446\u044C ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          const minValue = Number(issue2.minimum);
          const unit = getBelarusianPlural(minValue, sizing.unit.one, sizing.unit.few, sizing.unit.many);
          return `\u0417\u0430\u043D\u0430\u0434\u0442\u0430 \u043C\u0430\u043B\u044B: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F, \u0448\u0442\u043E ${issue2.origin} \u043F\u0430\u0432\u0456\u043D\u043D\u0430 ${sizing.verb} ${adj}${issue2.minimum.toString()} ${unit}`;
        }
        return `\u0417\u0430\u043D\u0430\u0434\u0442\u0430 \u043C\u0430\u043B\u044B: \u0447\u0430\u043A\u0430\u043B\u0430\u0441\u044F, \u0448\u0442\u043E ${issue2.origin} \u043F\u0430\u0432\u0456\u043D\u043D\u0430 \u0431\u044B\u0446\u044C ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0440\u0430\u0434\u043E\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u043F\u0430\u0447\u044B\u043D\u0430\u0446\u0446\u0430 \u0437 "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0440\u0430\u0434\u043E\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u0437\u0430\u043A\u0430\u043D\u0447\u0432\u0430\u0446\u0446\u0430 \u043D\u0430 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0440\u0430\u0434\u043E\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u0437\u043C\u044F\u0448\u0447\u0430\u0446\u044C "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u0440\u0430\u0434\u043E\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u0430\u0434\u043F\u0430\u0432\u044F\u0434\u0430\u0446\u044C \u0448\u0430\u0431\u043B\u043E\u043D\u0443 ${_issue.pattern}`;
        return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u043B\u0456\u043A: \u043F\u0430\u0432\u0456\u043D\u0435\u043D \u0431\u044B\u0446\u044C \u043A\u0440\u0430\u0442\u043D\u044B\u043C ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\u041D\u0435\u0440\u0430\u0441\u043F\u0430\u0437\u043D\u0430\u043D\u044B ${issue2.keys.length > 1 ? "\u043A\u043B\u044E\u0447\u044B" : "\u043A\u043B\u044E\u0447"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u043A\u043B\u044E\u0447 \u0443 ${issue2.origin}`;
      case "invalid_union":
        return "\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434";
      case "invalid_element":
        return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u0430\u0435 \u0437\u043D\u0430\u0447\u044D\u043D\u043D\u0435 \u045E ${issue2.origin}`;
      default:
        return `\u041D\u044F\u043F\u0440\u0430\u0432\u0456\u043B\u044C\u043D\u044B \u045E\u0432\u043E\u0434`;
    }
  };
};
function be_default() {
  return {
    localeError: error3()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/bg.js
var error4 = () => {
  const Sizable = {
    string: { unit: "\u0441\u0438\u043C\u0432\u043E\u043B\u0430", verb: "\u0434\u0430 \u0441\u044A\u0434\u044A\u0440\u0436\u0430" },
    file: { unit: "\u0431\u0430\u0439\u0442\u0430", verb: "\u0434\u0430 \u0441\u044A\u0434\u044A\u0440\u0436\u0430" },
    array: { unit: "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0430", verb: "\u0434\u0430 \u0441\u044A\u0434\u044A\u0440\u0436\u0430" },
    set: { unit: "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0430", verb: "\u0434\u0430 \u0441\u044A\u0434\u044A\u0440\u0436\u0430" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0432\u0445\u043E\u0434",
    email: "\u0438\u043C\u0435\u0439\u043B \u0430\u0434\u0440\u0435\u0441",
    url: "URL",
    emoji: "\u0435\u043C\u043E\u0434\u0436\u0438",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \u0432\u0440\u0435\u043C\u0435",
    date: "ISO \u0434\u0430\u0442\u0430",
    time: "ISO \u0432\u0440\u0435\u043C\u0435",
    duration: "ISO \u043F\u0440\u043E\u0434\u044A\u043B\u0436\u0438\u0442\u0435\u043B\u043D\u043E\u0441\u0442",
    ipv4: "IPv4 \u0430\u0434\u0440\u0435\u0441",
    ipv6: "IPv6 \u0430\u0434\u0440\u0435\u0441",
    cidrv4: "IPv4 \u0434\u0438\u0430\u043F\u0430\u0437\u043E\u043D",
    cidrv6: "IPv6 \u0434\u0438\u0430\u043F\u0430\u0437\u043E\u043D",
    base64: "base64-\u043A\u043E\u0434\u0438\u0440\u0430\u043D \u043D\u0438\u0437",
    base64url: "base64url-\u043A\u043E\u0434\u0438\u0440\u0430\u043D \u043D\u0438\u0437",
    json_string: "JSON \u043D\u0438\u0437",
    e164: "E.164 \u043D\u043E\u043C\u0435\u0440",
    jwt: "JWT",
    template_literal: "\u0432\u0445\u043E\u0434"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0447\u0438\u0441\u043B\u043E",
    array: "\u043C\u0430\u0441\u0438\u0432"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u0432\u0445\u043E\u0434: \u043E\u0447\u0430\u043A\u0432\u0430\u043D instanceof ${issue2.expected}, \u043F\u043E\u043B\u0443\u0447\u0435\u043D ${received}`;
        }
        return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u0432\u0445\u043E\u0434: \u043E\u0447\u0430\u043A\u0432\u0430\u043D ${expected}, \u043F\u043E\u043B\u0443\u0447\u0435\u043D ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u0432\u0445\u043E\u0434: \u043E\u0447\u0430\u043A\u0432\u0430\u043D ${stringifyPrimitive(issue2.values[0])}`;
        return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u0430 \u043E\u043F\u0446\u0438\u044F: \u043E\u0447\u0430\u043A\u0432\u0430\u043D\u043E \u0435\u0434\u043D\u043E \u043E\u0442 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u0422\u0432\u044A\u0440\u0434\u0435 \u0433\u043E\u043B\u044F\u043C\u043E: \u043E\u0447\u0430\u043A\u0432\u0430 \u0441\u0435 ${issue2.origin ?? "\u0441\u0442\u043E\u0439\u043D\u043E\u0441\u0442"} \u0434\u0430 \u0441\u044A\u0434\u044A\u0440\u0436\u0430 ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0430"}`;
        return `\u0422\u0432\u044A\u0440\u0434\u0435 \u0433\u043E\u043B\u044F\u043C\u043E: \u043E\u0447\u0430\u043A\u0432\u0430 \u0441\u0435 ${issue2.origin ?? "\u0441\u0442\u043E\u0439\u043D\u043E\u0441\u0442"} \u0434\u0430 \u0431\u044A\u0434\u0435 ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0422\u0432\u044A\u0440\u0434\u0435 \u043C\u0430\u043B\u043A\u043E: \u043E\u0447\u0430\u043A\u0432\u0430 \u0441\u0435 ${issue2.origin} \u0434\u0430 \u0441\u044A\u0434\u044A\u0440\u0436\u0430 ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u0422\u0432\u044A\u0440\u0434\u0435 \u043C\u0430\u043B\u043A\u043E: \u043E\u0447\u0430\u043A\u0432\u0430 \u0441\u0435 ${issue2.origin} \u0434\u0430 \u0431\u044A\u0434\u0435 ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u043D\u0438\u0437: \u0442\u0440\u044F\u0431\u0432\u0430 \u0434\u0430 \u0437\u0430\u043F\u043E\u0447\u0432\u0430 \u0441 "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u043D\u0438\u0437: \u0442\u0440\u044F\u0431\u0432\u0430 \u0434\u0430 \u0437\u0430\u0432\u044A\u0440\u0448\u0432\u0430 \u0441 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u043D\u0438\u0437: \u0442\u0440\u044F\u0431\u0432\u0430 \u0434\u0430 \u0432\u043A\u043B\u044E\u0447\u0432\u0430 "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u043D\u0438\u0437: \u0442\u0440\u044F\u0431\u0432\u0430 \u0434\u0430 \u0441\u044A\u0432\u043F\u0430\u0434\u0430 \u0441 ${_issue.pattern}`;
        let invalid_adj = "\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D";
        if (_issue.format === "emoji")
          invalid_adj = "\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u043E";
        if (_issue.format === "datetime")
          invalid_adj = "\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u043E";
        if (_issue.format === "date")
          invalid_adj = "\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u0430";
        if (_issue.format === "time")
          invalid_adj = "\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u043E";
        if (_issue.format === "duration")
          invalid_adj = "\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u0430";
        return `${invalid_adj} ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u043E \u0447\u0438\u0441\u043B\u043E: \u0442\u0440\u044F\u0431\u0432\u0430 \u0434\u0430 \u0431\u044A\u0434\u0435 \u043A\u0440\u0430\u0442\u043D\u043E \u043D\u0430 ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\u041D\u0435\u0440\u0430\u0437\u043F\u043E\u0437\u043D\u0430\u0442${issue2.keys.length > 1 ? "\u0438" : ""} \u043A\u043B\u044E\u0447${issue2.keys.length > 1 ? "\u043E\u0432\u0435" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u043A\u043B\u044E\u0447 \u0432 ${issue2.origin}`;
      case "invalid_union":
        return "\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u0432\u0445\u043E\u0434";
      case "invalid_element":
        return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u043D\u0430 \u0441\u0442\u043E\u0439\u043D\u043E\u0441\u0442 \u0432 ${issue2.origin}`;
      default:
        return `\u041D\u0435\u0432\u0430\u043B\u0438\u0434\u0435\u043D \u0432\u0445\u043E\u0434`;
    }
  };
};
function bg_default() {
  return {
    localeError: error4()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ca.js
var error5 = () => {
  const Sizable = {
    string: { unit: "car\xE0cters", verb: "contenir" },
    file: { unit: "bytes", verb: "contenir" },
    array: { unit: "elements", verb: "contenir" },
    set: { unit: "elements", verb: "contenir" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "entrada",
    email: "adre\xE7a electr\xF2nica",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "data i hora ISO",
    date: "data ISO",
    time: "hora ISO",
    duration: "durada ISO",
    ipv4: "adre\xE7a IPv4",
    ipv6: "adre\xE7a IPv6",
    cidrv4: "rang IPv4",
    cidrv6: "rang IPv6",
    base64: "cadena codificada en base64",
    base64url: "cadena codificada en base64url",
    json_string: "cadena JSON",
    e164: "n\xFAmero E.164",
    jwt: "JWT",
    template_literal: "entrada"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Tipus inv\xE0lid: s'esperava instanceof ${issue2.expected}, s'ha rebut ${received}`;
        }
        return `Tipus inv\xE0lid: s'esperava ${expected}, s'ha rebut ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Valor inv\xE0lid: s'esperava ${stringifyPrimitive(issue2.values[0])}`;
        return `Opci\xF3 inv\xE0lida: s'esperava una de ${joinValues(issue2.values, " o ")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "com a m\xE0xim" : "menys de";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Massa gran: s'esperava que ${issue2.origin ?? "el valor"} contingu\xE9s ${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "elements"}`;
        return `Massa gran: s'esperava que ${issue2.origin ?? "el valor"} fos ${adj} ${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? "com a m\xEDnim" : "m\xE9s de";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Massa petit: s'esperava que ${issue2.origin} contingu\xE9s ${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Massa petit: s'esperava que ${issue2.origin} fos ${adj} ${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `Format inv\xE0lid: ha de comen\xE7ar amb "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Format inv\xE0lid: ha d'acabar amb "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Format inv\xE0lid: ha d'incloure "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Format inv\xE0lid: ha de coincidir amb el patr\xF3 ${_issue.pattern}`;
        return `Format inv\xE0lid per a ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `N\xFAmero inv\xE0lid: ha de ser m\xFAltiple de ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Clau${issue2.keys.length > 1 ? "s" : ""} no reconeguda${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Clau inv\xE0lida a ${issue2.origin}`;
      case "invalid_union":
        return "Entrada inv\xE0lida";
      // Could also be "Tipus d'unió invàlid" but "Entrada invàlida" is more general
      case "invalid_element":
        return `Element inv\xE0lid a ${issue2.origin}`;
      default:
        return `Entrada inv\xE0lida`;
    }
  };
};
function ca_default() {
  return {
    localeError: error5()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/cs.js
var error6 = () => {
  const Sizable = {
    string: { unit: "znak\u016F", verb: "m\xEDt" },
    file: { unit: "bajt\u016F", verb: "m\xEDt" },
    array: { unit: "prvk\u016F", verb: "m\xEDt" },
    set: { unit: "prvk\u016F", verb: "m\xEDt" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "regul\xE1rn\xED v\xFDraz",
    email: "e-mailov\xE1 adresa",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "datum a \u010Das ve form\xE1tu ISO",
    date: "datum ve form\xE1tu ISO",
    time: "\u010Das ve form\xE1tu ISO",
    duration: "doba trv\xE1n\xED ISO",
    ipv4: "IPv4 adresa",
    ipv6: "IPv6 adresa",
    cidrv4: "rozsah IPv4",
    cidrv6: "rozsah IPv6",
    base64: "\u0159et\u011Bzec zak\xF3dovan\xFD ve form\xE1tu base64",
    base64url: "\u0159et\u011Bzec zak\xF3dovan\xFD ve form\xE1tu base64url",
    json_string: "\u0159et\u011Bzec ve form\xE1tu JSON",
    e164: "\u010D\xEDslo E.164",
    jwt: "JWT",
    template_literal: "vstup"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u010D\xEDslo",
    string: "\u0159et\u011Bzec",
    function: "funkce",
    array: "pole"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Neplatn\xFD vstup: o\u010Dek\xE1v\xE1no instanceof ${issue2.expected}, obdr\u017Eeno ${received}`;
        }
        return `Neplatn\xFD vstup: o\u010Dek\xE1v\xE1no ${expected}, obdr\u017Eeno ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Neplatn\xFD vstup: o\u010Dek\xE1v\xE1no ${stringifyPrimitive(issue2.values[0])}`;
        return `Neplatn\xE1 mo\u017Enost: o\u010Dek\xE1v\xE1na jedna z hodnot ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Hodnota je p\u0159\xEDli\u0161 velk\xE1: ${issue2.origin ?? "hodnota"} mus\xED m\xEDt ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "prvk\u016F"}`;
        }
        return `Hodnota je p\u0159\xEDli\u0161 velk\xE1: ${issue2.origin ?? "hodnota"} mus\xED b\xFDt ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Hodnota je p\u0159\xEDli\u0161 mal\xE1: ${issue2.origin ?? "hodnota"} mus\xED m\xEDt ${adj}${issue2.minimum.toString()} ${sizing.unit ?? "prvk\u016F"}`;
        }
        return `Hodnota je p\u0159\xEDli\u0161 mal\xE1: ${issue2.origin ?? "hodnota"} mus\xED b\xFDt ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Neplatn\xFD \u0159et\u011Bzec: mus\xED za\u010D\xEDnat na "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Neplatn\xFD \u0159et\u011Bzec: mus\xED kon\u010Dit na "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Neplatn\xFD \u0159et\u011Bzec: mus\xED obsahovat "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Neplatn\xFD \u0159et\u011Bzec: mus\xED odpov\xEDdat vzoru ${_issue.pattern}`;
        return `Neplatn\xFD form\xE1t ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Neplatn\xE9 \u010D\xEDslo: mus\xED b\xFDt n\xE1sobkem ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Nezn\xE1m\xE9 kl\xED\u010De: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Neplatn\xFD kl\xED\u010D v ${issue2.origin}`;
      case "invalid_union":
        return "Neplatn\xFD vstup";
      case "invalid_element":
        return `Neplatn\xE1 hodnota v ${issue2.origin}`;
      default:
        return `Neplatn\xFD vstup`;
    }
  };
};
function cs_default() {
  return {
    localeError: error6()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/da.js
var error7 = () => {
  const Sizable = {
    string: { unit: "tegn", verb: "havde" },
    file: { unit: "bytes", verb: "havde" },
    array: { unit: "elementer", verb: "indeholdt" },
    set: { unit: "elementer", verb: "indeholdt" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "e-mailadresse",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO dato- og klokkesl\xE6t",
    date: "ISO-dato",
    time: "ISO-klokkesl\xE6t",
    duration: "ISO-varighed",
    ipv4: "IPv4-omr\xE5de",
    ipv6: "IPv6-omr\xE5de",
    cidrv4: "IPv4-spektrum",
    cidrv6: "IPv6-spektrum",
    base64: "base64-kodet streng",
    base64url: "base64url-kodet streng",
    json_string: "JSON-streng",
    e164: "E.164-nummer",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN",
    string: "streng",
    number: "tal",
    boolean: "boolean",
    array: "liste",
    object: "objekt",
    set: "s\xE6t",
    file: "fil"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Ugyldigt input: forventede instanceof ${issue2.expected}, fik ${received}`;
        }
        return `Ugyldigt input: forventede ${expected}, fik ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Ugyldig v\xE6rdi: forventede ${stringifyPrimitive(issue2.values[0])}`;
        return `Ugyldigt valg: forventede en af f\xF8lgende ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        if (sizing)
          return `For stor: forventede ${origin ?? "value"} ${sizing.verb} ${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "elementer"}`;
        return `For stor: forventede ${origin ?? "value"} havde ${adj} ${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        if (sizing) {
          return `For lille: forventede ${origin} ${sizing.verb} ${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `For lille: forventede ${origin} havde ${adj} ${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Ugyldig streng: skal starte med "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Ugyldig streng: skal ende med "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Ugyldig streng: skal indeholde "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Ugyldig streng: skal matche m\xF8nsteret ${_issue.pattern}`;
        return `Ugyldig ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Ugyldigt tal: skal v\xE6re deleligt med ${issue2.divisor}`;
      case "unrecognized_keys":
        return `${issue2.keys.length > 1 ? "Ukendte n\xF8gler" : "Ukendt n\xF8gle"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Ugyldig n\xF8gle i ${issue2.origin}`;
      case "invalid_union":
        return "Ugyldigt input: matcher ingen af de tilladte typer";
      case "invalid_element":
        return `Ugyldig v\xE6rdi i ${issue2.origin}`;
      default:
        return `Ugyldigt input`;
    }
  };
};
function da_default() {
  return {
    localeError: error7()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/de.js
var error8 = () => {
  const Sizable = {
    string: { unit: "Zeichen", verb: "zu haben" },
    file: { unit: "Bytes", verb: "zu haben" },
    array: { unit: "Elemente", verb: "zu haben" },
    set: { unit: "Elemente", verb: "zu haben" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "Eingabe",
    email: "E-Mail-Adresse",
    url: "URL",
    emoji: "Emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO-Datum und -Uhrzeit",
    date: "ISO-Datum",
    time: "ISO-Uhrzeit",
    duration: "ISO-Dauer",
    ipv4: "IPv4-Adresse",
    ipv6: "IPv6-Adresse",
    cidrv4: "IPv4-Bereich",
    cidrv6: "IPv6-Bereich",
    base64: "Base64-codierter String",
    base64url: "Base64-URL-codierter String",
    json_string: "JSON-String",
    e164: "E.164-Nummer",
    jwt: "JWT",
    template_literal: "Eingabe"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "Zahl",
    array: "Array"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Ung\xFCltige Eingabe: erwartet instanceof ${issue2.expected}, erhalten ${received}`;
        }
        return `Ung\xFCltige Eingabe: erwartet ${expected}, erhalten ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Ung\xFCltige Eingabe: erwartet ${stringifyPrimitive(issue2.values[0])}`;
        return `Ung\xFCltige Option: erwartet eine von ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Zu gro\xDF: erwartet, dass ${issue2.origin ?? "Wert"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "Elemente"} hat`;
        return `Zu gro\xDF: erwartet, dass ${issue2.origin ?? "Wert"} ${adj}${issue2.maximum.toString()} ist`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Zu klein: erwartet, dass ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit} hat`;
        }
        return `Zu klein: erwartet, dass ${issue2.origin} ${adj}${issue2.minimum.toString()} ist`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Ung\xFCltiger String: muss mit "${_issue.prefix}" beginnen`;
        if (_issue.format === "ends_with")
          return `Ung\xFCltiger String: muss mit "${_issue.suffix}" enden`;
        if (_issue.format === "includes")
          return `Ung\xFCltiger String: muss "${_issue.includes}" enthalten`;
        if (_issue.format === "regex")
          return `Ung\xFCltiger String: muss dem Muster ${_issue.pattern} entsprechen`;
        return `Ung\xFCltig: ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Ung\xFCltige Zahl: muss ein Vielfaches von ${issue2.divisor} sein`;
      case "unrecognized_keys":
        return `${issue2.keys.length > 1 ? "Unbekannte Schl\xFCssel" : "Unbekannter Schl\xFCssel"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Ung\xFCltiger Schl\xFCssel in ${issue2.origin}`;
      case "invalid_union":
        return "Ung\xFCltige Eingabe";
      case "invalid_element":
        return `Ung\xFCltiger Wert in ${issue2.origin}`;
      default:
        return `Ung\xFCltige Eingabe`;
    }
  };
};
function de_default() {
  return {
    localeError: error8()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/el.js
var error9 = () => {
  const Sizable = {
    string: { unit: "\u03C7\u03B1\u03C1\u03B1\u03BA\u03C4\u03AE\u03C1\u03B5\u03C2", verb: "\u03BD\u03B1 \u03AD\u03C7\u03B5\u03B9" },
    file: { unit: "bytes", verb: "\u03BD\u03B1 \u03AD\u03C7\u03B5\u03B9" },
    array: { unit: "\u03C3\u03C4\u03BF\u03B9\u03C7\u03B5\u03AF\u03B1", verb: "\u03BD\u03B1 \u03AD\u03C7\u03B5\u03B9" },
    set: { unit: "\u03C3\u03C4\u03BF\u03B9\u03C7\u03B5\u03AF\u03B1", verb: "\u03BD\u03B1 \u03AD\u03C7\u03B5\u03B9" },
    map: { unit: "\u03BA\u03B1\u03C4\u03B1\u03C7\u03C9\u03C1\u03AE\u03C3\u03B5\u03B9\u03C2", verb: "\u03BD\u03B1 \u03AD\u03C7\u03B5\u03B9" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u03B5\u03AF\u03C3\u03BF\u03B4\u03BF\u03C2",
    email: "\u03B4\u03B9\u03B5\u03CD\u03B8\u03C5\u03BD\u03C3\u03B7 email",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \u03B7\u03BC\u03B5\u03C1\u03BF\u03BC\u03B7\u03BD\u03AF\u03B1 \u03BA\u03B1\u03B9 \u03CE\u03C1\u03B1",
    date: "ISO \u03B7\u03BC\u03B5\u03C1\u03BF\u03BC\u03B7\u03BD\u03AF\u03B1",
    time: "ISO \u03CE\u03C1\u03B1",
    duration: "ISO \u03B4\u03B9\u03AC\u03C1\u03BA\u03B5\u03B9\u03B1",
    ipv4: "\u03B4\u03B9\u03B5\u03CD\u03B8\u03C5\u03BD\u03C3\u03B7 IPv4",
    ipv6: "\u03B4\u03B9\u03B5\u03CD\u03B8\u03C5\u03BD\u03C3\u03B7 IPv6",
    mac: "\u03B4\u03B9\u03B5\u03CD\u03B8\u03C5\u03BD\u03C3\u03B7 MAC",
    cidrv4: "\u03B5\u03CD\u03C1\u03BF\u03C2 IPv4",
    cidrv6: "\u03B5\u03CD\u03C1\u03BF\u03C2 IPv6",
    base64: "\u03C3\u03C5\u03BC\u03B2\u03BF\u03BB\u03BF\u03C3\u03B5\u03B9\u03C1\u03AC \u03BA\u03C9\u03B4\u03B9\u03BA\u03BF\u03C0\u03BF\u03B9\u03B7\u03BC\u03AD\u03BD\u03B7 \u03C3\u03B5 base64",
    base64url: "\u03C3\u03C5\u03BC\u03B2\u03BF\u03BB\u03BF\u03C3\u03B5\u03B9\u03C1\u03AC \u03BA\u03C9\u03B4\u03B9\u03BA\u03BF\u03C0\u03BF\u03B9\u03B7\u03BC\u03AD\u03BD\u03B7 \u03C3\u03B5 base64url",
    json_string: "\u03C3\u03C5\u03BC\u03B2\u03BF\u03BB\u03BF\u03C3\u03B5\u03B9\u03C1\u03AC JSON",
    e164: "\u03B1\u03C1\u03B9\u03B8\u03BC\u03CC\u03C2 E.164",
    jwt: "JWT",
    template_literal: "\u03B5\u03AF\u03C3\u03BF\u03B4\u03BF\u03C2"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (typeof issue2.expected === "string" && /^[A-Z]/.test(issue2.expected)) {
          return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03B5\u03AF\u03C3\u03BF\u03B4\u03BF\u03C2: \u03B1\u03BD\u03B1\u03BC\u03B5\u03BD\u03CC\u03C4\u03B1\u03BD instanceof ${issue2.expected}, \u03BB\u03AE\u03C6\u03B8\u03B7\u03BA\u03B5 ${received}`;
        }
        return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03B5\u03AF\u03C3\u03BF\u03B4\u03BF\u03C2: \u03B1\u03BD\u03B1\u03BC\u03B5\u03BD\u03CC\u03C4\u03B1\u03BD ${expected}, \u03BB\u03AE\u03C6\u03B8\u03B7\u03BA\u03B5 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03B5\u03AF\u03C3\u03BF\u03B4\u03BF\u03C2: \u03B1\u03BD\u03B1\u03BC\u03B5\u03BD\u03CC\u03C4\u03B1\u03BD ${stringifyPrimitive(issue2.values[0])}`;
        return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03B5\u03C0\u03B9\u03BB\u03BF\u03B3\u03AE: \u03B1\u03BD\u03B1\u03BC\u03B5\u03BD\u03CC\u03C4\u03B1\u03BD \u03AD\u03BD\u03B1 \u03B1\u03C0\u03CC ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u03A0\u03BF\u03BB\u03CD \u03BC\u03B5\u03B3\u03AC\u03BB\u03BF: \u03B1\u03BD\u03B1\u03BC\u03B5\u03BD\u03CC\u03C4\u03B1\u03BD ${issue2.origin ?? "\u03C4\u03B9\u03BC\u03AE"} \u03BD\u03B1 \u03AD\u03C7\u03B5\u03B9 ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u03C3\u03C4\u03BF\u03B9\u03C7\u03B5\u03AF\u03B1"}`;
        return `\u03A0\u03BF\u03BB\u03CD \u03BC\u03B5\u03B3\u03AC\u03BB\u03BF: \u03B1\u03BD\u03B1\u03BC\u03B5\u03BD\u03CC\u03C4\u03B1\u03BD ${issue2.origin ?? "\u03C4\u03B9\u03BC\u03AE"} \u03BD\u03B1 \u03B5\u03AF\u03BD\u03B1\u03B9 ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u03A0\u03BF\u03BB\u03CD \u03BC\u03B9\u03BA\u03C1\u03CC: \u03B1\u03BD\u03B1\u03BC\u03B5\u03BD\u03CC\u03C4\u03B1\u03BD ${issue2.origin} \u03BD\u03B1 \u03AD\u03C7\u03B5\u03B9 ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u03A0\u03BF\u03BB\u03CD \u03BC\u03B9\u03BA\u03C1\u03CC: \u03B1\u03BD\u03B1\u03BC\u03B5\u03BD\u03CC\u03C4\u03B1\u03BD ${issue2.origin} \u03BD\u03B1 \u03B5\u03AF\u03BD\u03B1\u03B9 ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03C3\u03C5\u03BC\u03B2\u03BF\u03BB\u03BF\u03C3\u03B5\u03B9\u03C1\u03AC: \u03C0\u03C1\u03AD\u03C0\u03B5\u03B9 \u03BD\u03B1 \u03BE\u03B5\u03BA\u03B9\u03BD\u03AC \u03BC\u03B5 "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03C3\u03C5\u03BC\u03B2\u03BF\u03BB\u03BF\u03C3\u03B5\u03B9\u03C1\u03AC: \u03C0\u03C1\u03AD\u03C0\u03B5\u03B9 \u03BD\u03B1 \u03C4\u03B5\u03BB\u03B5\u03B9\u03CE\u03BD\u03B5\u03B9 \u03BC\u03B5 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03C3\u03C5\u03BC\u03B2\u03BF\u03BB\u03BF\u03C3\u03B5\u03B9\u03C1\u03AC: \u03C0\u03C1\u03AD\u03C0\u03B5\u03B9 \u03BD\u03B1 \u03C0\u03B5\u03C1\u03B9\u03AD\u03C7\u03B5\u03B9 "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03C3\u03C5\u03BC\u03B2\u03BF\u03BB\u03BF\u03C3\u03B5\u03B9\u03C1\u03AC: \u03C0\u03C1\u03AD\u03C0\u03B5\u03B9 \u03BD\u03B1 \u03C4\u03B1\u03B9\u03C1\u03B9\u03AC\u03B6\u03B5\u03B9 \u03BC\u03B5 \u03C4\u03BF \u03BC\u03BF\u03C4\u03AF\u03B2\u03BF ${_issue.pattern}`;
        return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03BF: ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03BF\u03C2 \u03B1\u03C1\u03B9\u03B8\u03BC\u03CC\u03C2: \u03C0\u03C1\u03AD\u03C0\u03B5\u03B9 \u03BD\u03B1 \u03B5\u03AF\u03BD\u03B1\u03B9 \u03C0\u03BF\u03BB\u03BB\u03B1\u03C0\u03BB\u03AC\u03C3\u03B9\u03BF \u03C4\u03BF\u03C5 ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\u0386\u03B3\u03BD\u03C9\u03C3\u03C4${issue2.keys.length > 1 ? "\u03B1" : "\u03BF"} \u03BA\u03BB\u03B5\u03B9\u03B4${issue2.keys.length > 1 ? "\u03B9\u03AC" : "\u03AF"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03BF \u03BA\u03BB\u03B5\u03B9\u03B4\u03AF \u03C3\u03C4\u03BF ${issue2.origin}`;
      case "invalid_union":
        return "\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03B5\u03AF\u03C3\u03BF\u03B4\u03BF\u03C2";
      case "invalid_element":
        return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03C4\u03B9\u03BC\u03AE \u03C3\u03C4\u03BF ${issue2.origin}`;
      default:
        return `\u039C\u03B7 \u03AD\u03B3\u03BA\u03C5\u03C1\u03B7 \u03B5\u03AF\u03C3\u03BF\u03B4\u03BF\u03C2`;
    }
  };
};
function el_default() {
  return {
    localeError: error9()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/en.js
var error10 = () => {
  const Sizable = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "email address",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datetime",
    date: "ISO date",
    time: "ISO time",
    duration: "ISO duration",
    ipv4: "IPv4 address",
    ipv6: "IPv6 address",
    mac: "MAC address",
    cidrv4: "IPv4 range",
    cidrv6: "IPv6 range",
    base64: "base64-encoded string",
    base64url: "base64url-encoded string",
    json_string: "JSON string",
    e164: "E.164 number",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    // Compatibility: "nan" -> "NaN" for display
    nan: "NaN"
    // All other type names omitted - they fall back to raw values via ?? operator
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        return `Invalid input: expected ${expected}, received ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Invalid input: expected ${stringifyPrimitive(issue2.values[0])}`;
        return `Invalid option: expected one of ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Too big: expected ${issue2.origin ?? "value"} to have ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"}`;
        return `Too big: expected ${issue2.origin ?? "value"} to be ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Too small: expected ${issue2.origin} to have ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Too small: expected ${issue2.origin} to be ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `Invalid string: must start with "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Invalid string: must end with "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Invalid string: must include "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Invalid string: must match pattern ${_issue.pattern}`;
        return `Invalid ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Invalid key in ${issue2.origin}`;
      case "invalid_union":
        if (issue2.options && Array.isArray(issue2.options) && issue2.options.length > 0) {
          const opts = issue2.options.map((o) => `'${o}'`).join(" | ");
          return `Invalid discriminator value. Expected ${opts}`;
        }
        return "Invalid input";
      case "invalid_element":
        return `Invalid value in ${issue2.origin}`;
      default:
        return `Invalid input`;
    }
  };
};
function en_default() {
  return {
    localeError: error10()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/eo.js
var error11 = () => {
  const Sizable = {
    string: { unit: "karaktrojn", verb: "havi" },
    file: { unit: "bajtojn", verb: "havi" },
    array: { unit: "elementojn", verb: "havi" },
    set: { unit: "elementojn", verb: "havi" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "enigo",
    email: "retadreso",
    url: "URL",
    emoji: "emo\u011Dio",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO-datotempo",
    date: "ISO-dato",
    time: "ISO-tempo",
    duration: "ISO-da\u016Dro",
    ipv4: "IPv4-adreso",
    ipv6: "IPv6-adreso",
    cidrv4: "IPv4-rango",
    cidrv6: "IPv6-rango",
    base64: "64-ume kodita karaktraro",
    base64url: "URL-64-ume kodita karaktraro",
    json_string: "JSON-karaktraro",
    e164: "E.164-nombro",
    jwt: "JWT",
    template_literal: "enigo"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "nombro",
    array: "tabelo",
    null: "senvalora"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Nevalida enigo: atendi\u011Dis instanceof ${issue2.expected}, ricevi\u011Dis ${received}`;
        }
        return `Nevalida enigo: atendi\u011Dis ${expected}, ricevi\u011Dis ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Nevalida enigo: atendi\u011Dis ${stringifyPrimitive(issue2.values[0])}`;
        return `Nevalida opcio: atendi\u011Dis unu el ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Tro granda: atendi\u011Dis ke ${issue2.origin ?? "valoro"} havu ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementojn"}`;
        return `Tro granda: atendi\u011Dis ke ${issue2.origin ?? "valoro"} havu ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Tro malgranda: atendi\u011Dis ke ${issue2.origin} havu ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Tro malgranda: atendi\u011Dis ke ${issue2.origin} estu ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Nevalida karaktraro: devas komenci\u011Di per "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Nevalida karaktraro: devas fini\u011Di per "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Nevalida karaktraro: devas inkluzivi "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Nevalida karaktraro: devas kongrui kun la modelo ${_issue.pattern}`;
        return `Nevalida ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Nevalida nombro: devas esti oblo de ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Nekonata${issue2.keys.length > 1 ? "j" : ""} \u015Dlosilo${issue2.keys.length > 1 ? "j" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Nevalida \u015Dlosilo en ${issue2.origin}`;
      case "invalid_union":
        return "Nevalida enigo";
      case "invalid_element":
        return `Nevalida valoro en ${issue2.origin}`;
      default:
        return `Nevalida enigo`;
    }
  };
};
function eo_default() {
  return {
    localeError: error11()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/es.js
var error12 = () => {
  const Sizable = {
    string: { unit: "caracteres", verb: "tener" },
    file: { unit: "bytes", verb: "tener" },
    array: { unit: "elementos", verb: "tener" },
    set: { unit: "elementos", verb: "tener" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "entrada",
    email: "direcci\xF3n de correo electr\xF3nico",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "fecha y hora ISO",
    date: "fecha ISO",
    time: "hora ISO",
    duration: "duraci\xF3n ISO",
    ipv4: "direcci\xF3n IPv4",
    ipv6: "direcci\xF3n IPv6",
    cidrv4: "rango IPv4",
    cidrv6: "rango IPv6",
    base64: "cadena codificada en base64",
    base64url: "URL codificada en base64",
    json_string: "cadena JSON",
    e164: "n\xFAmero E.164",
    jwt: "JWT",
    template_literal: "entrada"
  };
  const TypeDictionary = {
    nan: "NaN",
    string: "texto",
    number: "n\xFAmero",
    boolean: "booleano",
    array: "arreglo",
    object: "objeto",
    set: "conjunto",
    file: "archivo",
    date: "fecha",
    bigint: "n\xFAmero grande",
    symbol: "s\xEDmbolo",
    undefined: "indefinido",
    null: "nulo",
    function: "funci\xF3n",
    map: "mapa",
    record: "registro",
    tuple: "tupla",
    enum: "enumeraci\xF3n",
    union: "uni\xF3n",
    literal: "literal",
    promise: "promesa",
    void: "vac\xEDo",
    never: "nunca",
    unknown: "desconocido",
    any: "cualquiera"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Entrada inv\xE1lida: se esperaba instanceof ${issue2.expected}, recibido ${received}`;
        }
        return `Entrada inv\xE1lida: se esperaba ${expected}, recibido ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Entrada inv\xE1lida: se esperaba ${stringifyPrimitive(issue2.values[0])}`;
        return `Opci\xF3n inv\xE1lida: se esperaba una de ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        if (sizing)
          return `Demasiado grande: se esperaba que ${origin ?? "valor"} tuviera ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementos"}`;
        return `Demasiado grande: se esperaba que ${origin ?? "valor"} fuera ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        if (sizing) {
          return `Demasiado peque\xF1o: se esperaba que ${origin} tuviera ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Demasiado peque\xF1o: se esperaba que ${origin} fuera ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Cadena inv\xE1lida: debe comenzar con "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Cadena inv\xE1lida: debe terminar en "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Cadena inv\xE1lida: debe incluir "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Cadena inv\xE1lida: debe coincidir con el patr\xF3n ${_issue.pattern}`;
        return `Inv\xE1lido ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `N\xFAmero inv\xE1lido: debe ser m\xFAltiplo de ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Llave${issue2.keys.length > 1 ? "s" : ""} desconocida${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Llave inv\xE1lida en ${TypeDictionary[issue2.origin] ?? issue2.origin}`;
      case "invalid_union":
        return "Entrada inv\xE1lida";
      case "invalid_element":
        return `Valor inv\xE1lido en ${TypeDictionary[issue2.origin] ?? issue2.origin}`;
      default:
        return `Entrada inv\xE1lida`;
    }
  };
};
function es_default() {
  return {
    localeError: error12()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/fa.js
var error13 = () => {
  const Sizable = {
    string: { unit: "\u06A9\u0627\u0631\u0627\u06A9\u062A\u0631", verb: "\u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F" },
    file: { unit: "\u0628\u0627\u06CC\u062A", verb: "\u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F" },
    array: { unit: "\u0622\u06CC\u062A\u0645", verb: "\u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F" },
    set: { unit: "\u0622\u06CC\u062A\u0645", verb: "\u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0648\u0631\u0648\u062F\u06CC",
    email: "\u0622\u062F\u0631\u0633 \u0627\u06CC\u0645\u06CC\u0644",
    url: "URL",
    emoji: "\u0627\u06CC\u0645\u0648\u062C\u06CC",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "\u062A\u0627\u0631\u06CC\u062E \u0648 \u0632\u0645\u0627\u0646 \u0627\u06CC\u0632\u0648",
    date: "\u062A\u0627\u0631\u06CC\u062E \u0627\u06CC\u0632\u0648",
    time: "\u0632\u0645\u0627\u0646 \u0627\u06CC\u0632\u0648",
    duration: "\u0645\u062F\u062A \u0632\u0645\u0627\u0646 \u0627\u06CC\u0632\u0648",
    ipv4: "IPv4 \u0622\u062F\u0631\u0633",
    ipv6: "IPv6 \u0622\u062F\u0631\u0633",
    cidrv4: "IPv4 \u062F\u0627\u0645\u0646\u0647",
    cidrv6: "IPv6 \u062F\u0627\u0645\u0646\u0647",
    base64: "base64-encoded \u0631\u0634\u062A\u0647",
    base64url: "base64url-encoded \u0631\u0634\u062A\u0647",
    json_string: "JSON \u0631\u0634\u062A\u0647",
    e164: "E.164 \u0639\u062F\u062F",
    jwt: "JWT",
    template_literal: "\u0648\u0631\u0648\u062F\u06CC"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0639\u062F\u062F",
    array: "\u0622\u0631\u0627\u06CC\u0647"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0645\u06CC\u200C\u0628\u0627\u06CC\u0633\u062A instanceof ${issue2.expected} \u0645\u06CC\u200C\u0628\u0648\u062F\u060C ${received} \u062F\u0631\u06CC\u0627\u0641\u062A \u0634\u062F`;
        }
        return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0645\u06CC\u200C\u0628\u0627\u06CC\u0633\u062A ${expected} \u0645\u06CC\u200C\u0628\u0648\u062F\u060C ${received} \u062F\u0631\u06CC\u0627\u0641\u062A \u0634\u062F`;
      }
      case "invalid_value":
        if (issue2.values.length === 1) {
          return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0645\u06CC\u200C\u0628\u0627\u06CC\u0633\u062A ${stringifyPrimitive(issue2.values[0])} \u0645\u06CC\u200C\u0628\u0648\u062F`;
        }
        return `\u06AF\u0632\u06CC\u0646\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0645\u06CC\u200C\u0628\u0627\u06CC\u0633\u062A \u06CC\u06A9\u06CC \u0627\u0632 ${joinValues(issue2.values, "|")} \u0645\u06CC\u200C\u0628\u0648\u062F`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u062E\u06CC\u0644\u06CC \u0628\u0632\u0631\u06AF: ${issue2.origin ?? "\u0645\u0642\u062F\u0627\u0631"} \u0628\u0627\u06CC\u062F ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0639\u0646\u0635\u0631"} \u0628\u0627\u0634\u062F`;
        }
        return `\u062E\u06CC\u0644\u06CC \u0628\u0632\u0631\u06AF: ${issue2.origin ?? "\u0645\u0642\u062F\u0627\u0631"} \u0628\u0627\u06CC\u062F ${adj}${issue2.maximum.toString()} \u0628\u0627\u0634\u062F`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u062E\u06CC\u0644\u06CC \u06A9\u0648\u0686\u06A9: ${issue2.origin} \u0628\u0627\u06CC\u062F ${adj}${issue2.minimum.toString()} ${sizing.unit} \u0628\u0627\u0634\u062F`;
        }
        return `\u062E\u06CC\u0644\u06CC \u06A9\u0648\u0686\u06A9: ${issue2.origin} \u0628\u0627\u06CC\u062F ${adj}${issue2.minimum.toString()} \u0628\u0627\u0634\u062F`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u0631\u0634\u062A\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0628\u0627 "${_issue.prefix}" \u0634\u0631\u0648\u0639 \u0634\u0648\u062F`;
        }
        if (_issue.format === "ends_with") {
          return `\u0631\u0634\u062A\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0628\u0627 "${_issue.suffix}" \u062A\u0645\u0627\u0645 \u0634\u0648\u062F`;
        }
        if (_issue.format === "includes") {
          return `\u0631\u0634\u062A\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0634\u0627\u0645\u0644 "${_issue.includes}" \u0628\u0627\u0634\u062F`;
        }
        if (_issue.format === "regex") {
          return `\u0631\u0634\u062A\u0647 \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0628\u0627 \u0627\u0644\u06AF\u0648\u06CC ${_issue.pattern} \u0645\u0637\u0627\u0628\u0642\u062A \u062F\u0627\u0634\u062A\u0647 \u0628\u0627\u0634\u062F`;
        }
        return `${FormatDictionary[_issue.format] ?? issue2.format} \u0646\u0627\u0645\u0639\u062A\u0628\u0631`;
      }
      case "not_multiple_of":
        return `\u0639\u062F\u062F \u0646\u0627\u0645\u0639\u062A\u0628\u0631: \u0628\u0627\u06CC\u062F \u0645\u0636\u0631\u0628 ${issue2.divisor} \u0628\u0627\u0634\u062F`;
      case "unrecognized_keys":
        return `\u06A9\u0644\u06CC\u062F${issue2.keys.length > 1 ? "\u0647\u0627\u06CC" : ""} \u0646\u0627\u0634\u0646\u0627\u0633: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u06A9\u0644\u06CC\u062F \u0646\u0627\u0634\u0646\u0627\u0633 \u062F\u0631 ${issue2.origin}`;
      case "invalid_union":
        return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631`;
      case "invalid_element":
        return `\u0645\u0642\u062F\u0627\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u062F\u0631 ${issue2.origin}`;
      default:
        return `\u0648\u0631\u0648\u062F\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631`;
    }
  };
};
function fa_default() {
  return {
    localeError: error13()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/fi.js
var error14 = () => {
  const Sizable = {
    string: { unit: "merkki\xE4", subject: "merkkijonon" },
    file: { unit: "tavua", subject: "tiedoston" },
    array: { unit: "alkiota", subject: "listan" },
    set: { unit: "alkiota", subject: "joukon" },
    number: { unit: "", subject: "luvun" },
    bigint: { unit: "", subject: "suuren kokonaisluvun" },
    int: { unit: "", subject: "kokonaisluvun" },
    date: { unit: "", subject: "p\xE4iv\xE4m\xE4\xE4r\xE4n" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "s\xE4\xE4nn\xF6llinen lauseke",
    email: "s\xE4hk\xF6postiosoite",
    url: "URL-osoite",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO-aikaleima",
    date: "ISO-p\xE4iv\xE4m\xE4\xE4r\xE4",
    time: "ISO-aika",
    duration: "ISO-kesto",
    ipv4: "IPv4-osoite",
    ipv6: "IPv6-osoite",
    cidrv4: "IPv4-alue",
    cidrv6: "IPv6-alue",
    base64: "base64-koodattu merkkijono",
    base64url: "base64url-koodattu merkkijono",
    json_string: "JSON-merkkijono",
    e164: "E.164-luku",
    jwt: "JWT",
    template_literal: "templaattimerkkijono"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Virheellinen tyyppi: odotettiin instanceof ${issue2.expected}, oli ${received}`;
        }
        return `Virheellinen tyyppi: odotettiin ${expected}, oli ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Virheellinen sy\xF6te: t\xE4ytyy olla ${stringifyPrimitive(issue2.values[0])}`;
        return `Virheellinen valinta: t\xE4ytyy olla yksi seuraavista: ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Liian suuri: ${sizing.subject} t\xE4ytyy olla ${adj}${issue2.maximum.toString()} ${sizing.unit}`.trim();
        }
        return `Liian suuri: arvon t\xE4ytyy olla ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Liian pieni: ${sizing.subject} t\xE4ytyy olla ${adj}${issue2.minimum.toString()} ${sizing.unit}`.trim();
        }
        return `Liian pieni: arvon t\xE4ytyy olla ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Virheellinen sy\xF6te: t\xE4ytyy alkaa "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Virheellinen sy\xF6te: t\xE4ytyy loppua "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Virheellinen sy\xF6te: t\xE4ytyy sis\xE4lt\xE4\xE4 "${_issue.includes}"`;
        if (_issue.format === "regex") {
          return `Virheellinen sy\xF6te: t\xE4ytyy vastata s\xE4\xE4nn\xF6llist\xE4 lauseketta ${_issue.pattern}`;
        }
        return `Virheellinen ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Virheellinen luku: t\xE4ytyy olla luvun ${issue2.divisor} monikerta`;
      case "unrecognized_keys":
        return `${issue2.keys.length > 1 ? "Tuntemattomat avaimet" : "Tuntematon avain"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return "Virheellinen avain tietueessa";
      case "invalid_union":
        return "Virheellinen unioni";
      case "invalid_element":
        return "Virheellinen arvo joukossa";
      default:
        return `Virheellinen sy\xF6te`;
    }
  };
};
function fi_default() {
  return {
    localeError: error14()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/fr.js
var error15 = () => {
  const Sizable = {
    string: { unit: "caract\xE8res", verb: "avoir" },
    file: { unit: "octets", verb: "avoir" },
    array: { unit: "\xE9l\xE9ments", verb: "avoir" },
    set: { unit: "\xE9l\xE9ments", verb: "avoir" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "entr\xE9e",
    email: "adresse e-mail",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "date et heure ISO",
    date: "date ISO",
    time: "heure ISO",
    duration: "dur\xE9e ISO",
    ipv4: "adresse IPv4",
    ipv6: "adresse IPv6",
    cidrv4: "plage IPv4",
    cidrv6: "plage IPv6",
    base64: "cha\xEEne encod\xE9e en base64",
    base64url: "cha\xEEne encod\xE9e en base64url",
    json_string: "cha\xEEne JSON",
    e164: "num\xE9ro E.164",
    jwt: "JWT",
    template_literal: "entr\xE9e"
  };
  const TypeDictionary = {
    string: "cha\xEEne",
    number: "nombre",
    int: "entier",
    boolean: "bool\xE9en",
    bigint: "grand entier",
    symbol: "symbole",
    undefined: "ind\xE9fini",
    null: "null",
    never: "jamais",
    void: "vide",
    date: "date",
    array: "tableau",
    object: "objet",
    tuple: "tuple",
    record: "enregistrement",
    map: "carte",
    set: "ensemble",
    file: "fichier",
    nonoptional: "non-optionnel",
    nan: "NaN",
    function: "fonction"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Entr\xE9e invalide : instanceof ${issue2.expected} attendu, ${received} re\xE7u`;
        }
        return `Entr\xE9e invalide : ${expected} attendu, ${received} re\xE7u`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Entr\xE9e invalide : ${stringifyPrimitive(issue2.values[0])} attendu`;
        return `Option invalide : une valeur parmi ${joinValues(issue2.values, "|")} attendue`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Trop grand : ${TypeDictionary[issue2.origin] ?? "valeur"} doit ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\xE9l\xE9ment(s)"}`;
        return `Trop grand : ${TypeDictionary[issue2.origin] ?? "valeur"} doit \xEAtre ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Trop petit : ${TypeDictionary[issue2.origin] ?? "valeur"} doit ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        return `Trop petit : ${TypeDictionary[issue2.origin] ?? "valeur"} doit \xEAtre ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Cha\xEEne invalide : doit commencer par "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Cha\xEEne invalide : doit se terminer par "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Cha\xEEne invalide : doit inclure "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Cha\xEEne invalide : doit correspondre au mod\xE8le ${_issue.pattern}`;
        return `${FormatDictionary[_issue.format] ?? issue2.format} invalide`;
      }
      case "not_multiple_of":
        return `Nombre invalide : doit \xEAtre un multiple de ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Cl\xE9${issue2.keys.length > 1 ? "s" : ""} non reconnue${issue2.keys.length > 1 ? "s" : ""} : ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Cl\xE9 invalide dans ${issue2.origin}`;
      case "invalid_union":
        return "Entr\xE9e invalide";
      case "invalid_element":
        return `Valeur invalide dans ${issue2.origin}`;
      default:
        return `Entr\xE9e invalide`;
    }
  };
};
function fr_default() {
  return {
    localeError: error15()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/fr-CA.js
var error16 = () => {
  const Sizable = {
    string: { unit: "caract\xE8res", verb: "avoir" },
    file: { unit: "octets", verb: "avoir" },
    array: { unit: "\xE9l\xE9ments", verb: "avoir" },
    set: { unit: "\xE9l\xE9ments", verb: "avoir" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "entr\xE9e",
    email: "adresse courriel",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "date-heure ISO",
    date: "date ISO",
    time: "heure ISO",
    duration: "dur\xE9e ISO",
    ipv4: "adresse IPv4",
    ipv6: "adresse IPv6",
    cidrv4: "plage IPv4",
    cidrv6: "plage IPv6",
    base64: "cha\xEEne encod\xE9e en base64",
    base64url: "cha\xEEne encod\xE9e en base64url",
    json_string: "cha\xEEne JSON",
    e164: "num\xE9ro E.164",
    jwt: "JWT",
    template_literal: "entr\xE9e"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Entr\xE9e invalide : attendu instanceof ${issue2.expected}, re\xE7u ${received}`;
        }
        return `Entr\xE9e invalide : attendu ${expected}, re\xE7u ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Entr\xE9e invalide : attendu ${stringifyPrimitive(issue2.values[0])}`;
        return `Option invalide : attendu l'une des valeurs suivantes ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "\u2264" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Trop grand : attendu que ${issue2.origin ?? "la valeur"} ait ${adj}${issue2.maximum.toString()} ${sizing.unit}`;
        return `Trop grand : attendu que ${issue2.origin ?? "la valeur"} soit ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? "\u2265" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Trop petit : attendu que ${issue2.origin} ait ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Trop petit : attendu que ${issue2.origin} soit ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `Cha\xEEne invalide : doit commencer par "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Cha\xEEne invalide : doit se terminer par "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Cha\xEEne invalide : doit inclure "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Cha\xEEne invalide : doit correspondre au motif ${_issue.pattern}`;
        return `${FormatDictionary[_issue.format] ?? issue2.format} invalide`;
      }
      case "not_multiple_of":
        return `Nombre invalide : doit \xEAtre un multiple de ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Cl\xE9${issue2.keys.length > 1 ? "s" : ""} non reconnue${issue2.keys.length > 1 ? "s" : ""} : ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Cl\xE9 invalide dans ${issue2.origin}`;
      case "invalid_union":
        return "Entr\xE9e invalide";
      case "invalid_element":
        return `Valeur invalide dans ${issue2.origin}`;
      default:
        return `Entr\xE9e invalide`;
    }
  };
};
function fr_CA_default() {
  return {
    localeError: error16()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/he.js
var error17 = () => {
  const TypeNames = {
    string: { label: "\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA", gender: "f" },
    number: { label: "\u05DE\u05E1\u05E4\u05E8", gender: "m" },
    boolean: { label: "\u05E2\u05E8\u05DA \u05D1\u05D5\u05DC\u05D9\u05D0\u05E0\u05D9", gender: "m" },
    bigint: { label: "BigInt", gender: "m" },
    date: { label: "\u05EA\u05D0\u05E8\u05D9\u05DA", gender: "m" },
    array: { label: "\u05DE\u05E2\u05E8\u05DA", gender: "m" },
    object: { label: "\u05D0\u05D5\u05D1\u05D9\u05D9\u05E7\u05D8", gender: "m" },
    null: { label: "\u05E2\u05E8\u05DA \u05E8\u05D9\u05E7 (null)", gender: "m" },
    undefined: { label: "\u05E2\u05E8\u05DA \u05DC\u05D0 \u05DE\u05D5\u05D2\u05D3\u05E8 (undefined)", gender: "m" },
    symbol: { label: "\u05E1\u05D9\u05DE\u05D1\u05D5\u05DC (Symbol)", gender: "m" },
    function: { label: "\u05E4\u05D5\u05E0\u05E7\u05E6\u05D9\u05D4", gender: "f" },
    map: { label: "\u05DE\u05E4\u05D4 (Map)", gender: "f" },
    set: { label: "\u05E7\u05D1\u05D5\u05E6\u05D4 (Set)", gender: "f" },
    file: { label: "\u05E7\u05D5\u05D1\u05E5", gender: "m" },
    promise: { label: "Promise", gender: "m" },
    NaN: { label: "NaN", gender: "m" },
    unknown: { label: "\u05E2\u05E8\u05DA \u05DC\u05D0 \u05D9\u05D3\u05D5\u05E2", gender: "m" },
    value: { label: "\u05E2\u05E8\u05DA", gender: "m" }
  };
  const Sizable = {
    string: { unit: "\u05EA\u05D5\u05D5\u05D9\u05DD", shortLabel: "\u05E7\u05E6\u05E8", longLabel: "\u05D0\u05E8\u05D5\u05DA" },
    file: { unit: "\u05D1\u05D9\u05D9\u05D8\u05D9\u05DD", shortLabel: "\u05E7\u05D8\u05DF", longLabel: "\u05D2\u05D3\u05D5\u05DC" },
    array: { unit: "\u05E4\u05E8\u05D9\u05D8\u05D9\u05DD", shortLabel: "\u05E7\u05D8\u05DF", longLabel: "\u05D2\u05D3\u05D5\u05DC" },
    set: { unit: "\u05E4\u05E8\u05D9\u05D8\u05D9\u05DD", shortLabel: "\u05E7\u05D8\u05DF", longLabel: "\u05D2\u05D3\u05D5\u05DC" },
    number: { unit: "", shortLabel: "\u05E7\u05D8\u05DF", longLabel: "\u05D2\u05D3\u05D5\u05DC" }
    // no unit
  };
  const typeEntry = (t) => t ? TypeNames[t] : void 0;
  const typeLabel = (t) => {
    const e = typeEntry(t);
    if (e)
      return e.label;
    return t ?? TypeNames.unknown.label;
  };
  const withDefinite = (t) => `\u05D4${typeLabel(t)}`;
  const verbFor = (t) => {
    const e = typeEntry(t);
    const gender = e?.gender ?? "m";
    return gender === "f" ? "\u05E6\u05E8\u05D9\u05DB\u05D4 \u05DC\u05D4\u05D9\u05D5\u05EA" : "\u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA";
  };
  const getSizing = (origin) => {
    if (!origin)
      return null;
    return Sizable[origin] ?? null;
  };
  const FormatDictionary = {
    regex: { label: "\u05E7\u05DC\u05D8", gender: "m" },
    email: { label: "\u05DB\u05EA\u05D5\u05D1\u05EA \u05D0\u05D9\u05DE\u05D9\u05D9\u05DC", gender: "f" },
    url: { label: "\u05DB\u05EA\u05D5\u05D1\u05EA \u05E8\u05E9\u05EA", gender: "f" },
    emoji: { label: "\u05D0\u05D9\u05DE\u05D5\u05D2'\u05D9", gender: "m" },
    uuid: { label: "UUID", gender: "m" },
    nanoid: { label: "nanoid", gender: "m" },
    guid: { label: "GUID", gender: "m" },
    cuid: { label: "cuid", gender: "m" },
    cuid2: { label: "cuid2", gender: "m" },
    ulid: { label: "ULID", gender: "m" },
    xid: { label: "XID", gender: "m" },
    ksuid: { label: "KSUID", gender: "m" },
    datetime: { label: "\u05EA\u05D0\u05E8\u05D9\u05DA \u05D5\u05D6\u05DE\u05DF ISO", gender: "m" },
    date: { label: "\u05EA\u05D0\u05E8\u05D9\u05DA ISO", gender: "m" },
    time: { label: "\u05D6\u05DE\u05DF ISO", gender: "m" },
    duration: { label: "\u05DE\u05E9\u05DA \u05D6\u05DE\u05DF ISO", gender: "m" },
    ipv4: { label: "\u05DB\u05EA\u05D5\u05D1\u05EA IPv4", gender: "f" },
    ipv6: { label: "\u05DB\u05EA\u05D5\u05D1\u05EA IPv6", gender: "f" },
    cidrv4: { label: "\u05D8\u05D5\u05D5\u05D7 IPv4", gender: "m" },
    cidrv6: { label: "\u05D8\u05D5\u05D5\u05D7 IPv6", gender: "m" },
    base64: { label: "\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05D1\u05D1\u05E1\u05D9\u05E1 64", gender: "f" },
    base64url: { label: "\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05D1\u05D1\u05E1\u05D9\u05E1 64 \u05DC\u05DB\u05EA\u05D5\u05D1\u05D5\u05EA \u05E8\u05E9\u05EA", gender: "f" },
    json_string: { label: "\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA JSON", gender: "f" },
    e164: { label: "\u05DE\u05E1\u05E4\u05E8 E.164", gender: "m" },
    jwt: { label: "JWT", gender: "m" },
    ends_with: { label: "\u05E7\u05DC\u05D8", gender: "m" },
    includes: { label: "\u05E7\u05DC\u05D8", gender: "m" },
    lowercase: { label: "\u05E7\u05DC\u05D8", gender: "m" },
    starts_with: { label: "\u05E7\u05DC\u05D8", gender: "m" },
    uppercase: { label: "\u05E7\u05DC\u05D8", gender: "m" }
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expectedKey = issue2.expected;
        const expected = TypeDictionary[expectedKey ?? ""] ?? typeLabel(expectedKey);
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? TypeNames[receivedType]?.label ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA instanceof ${issue2.expected}, \u05D4\u05EA\u05E7\u05D1\u05DC ${received}`;
        }
        return `\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA ${expected}, \u05D4\u05EA\u05E7\u05D1\u05DC ${received}`;
      }
      case "invalid_value": {
        if (issue2.values.length === 1) {
          return `\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05D4\u05E2\u05E8\u05DA \u05D7\u05D9\u05D9\u05D1 \u05DC\u05D4\u05D9\u05D5\u05EA ${stringifyPrimitive(issue2.values[0])}`;
        }
        const stringified = issue2.values.map((v) => stringifyPrimitive(v));
        if (issue2.values.length === 2) {
          return `\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05D4\u05D0\u05E4\u05E9\u05E8\u05D5\u05D9\u05D5\u05EA \u05D4\u05DE\u05EA\u05D0\u05D9\u05DE\u05D5\u05EA \u05D4\u05DF ${stringified[0]} \u05D0\u05D5 ${stringified[1]}`;
        }
        const lastValue = stringified[stringified.length - 1];
        const restValues = stringified.slice(0, -1).join(", ");
        return `\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05D4\u05D0\u05E4\u05E9\u05E8\u05D5\u05D9\u05D5\u05EA \u05D4\u05DE\u05EA\u05D0\u05D9\u05DE\u05D5\u05EA \u05D4\u05DF ${restValues} \u05D0\u05D5 ${lastValue}`;
      }
      case "too_big": {
        const sizing = getSizing(issue2.origin);
        const subject = withDefinite(issue2.origin ?? "value");
        if (issue2.origin === "string") {
          return `${sizing?.longLabel ?? "\u05D0\u05E8\u05D5\u05DA"} \u05DE\u05D3\u05D9: ${subject} \u05E6\u05E8\u05D9\u05DB\u05D4 \u05DC\u05D4\u05DB\u05D9\u05DC ${issue2.maximum.toString()} ${sizing?.unit ?? ""} ${issue2.inclusive ? "\u05D0\u05D5 \u05E4\u05D7\u05D5\u05EA" : "\u05DC\u05DB\u05DC \u05D4\u05D9\u05D5\u05EA\u05E8"}`.trim();
        }
        if (issue2.origin === "number") {
          const comparison = issue2.inclusive ? `\u05E7\u05D8\u05DF \u05D0\u05D5 \u05E9\u05D5\u05D5\u05D4 \u05DC-${issue2.maximum}` : `\u05E7\u05D8\u05DF \u05DE-${issue2.maximum}`;
          return `\u05D2\u05D3\u05D5\u05DC \u05DE\u05D3\u05D9: ${subject} \u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA ${comparison}`;
        }
        if (issue2.origin === "array" || issue2.origin === "set") {
          const verb = issue2.origin === "set" ? "\u05E6\u05E8\u05D9\u05DB\u05D4" : "\u05E6\u05E8\u05D9\u05DA";
          const comparison = issue2.inclusive ? `${issue2.maximum} ${sizing?.unit ?? ""} \u05D0\u05D5 \u05E4\u05D7\u05D5\u05EA` : `\u05E4\u05D7\u05D5\u05EA \u05DE-${issue2.maximum} ${sizing?.unit ?? ""}`;
          return `\u05D2\u05D3\u05D5\u05DC \u05DE\u05D3\u05D9: ${subject} ${verb} \u05DC\u05D4\u05DB\u05D9\u05DC ${comparison}`.trim();
        }
        const adj = issue2.inclusive ? "<=" : "<";
        const be = verbFor(issue2.origin ?? "value");
        if (sizing?.unit) {
          return `${sizing.longLabel} \u05DE\u05D3\u05D9: ${subject} ${be} ${adj}${issue2.maximum.toString()} ${sizing.unit}`;
        }
        return `${sizing?.longLabel ?? "\u05D2\u05D3\u05D5\u05DC"} \u05DE\u05D3\u05D9: ${subject} ${be} ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const sizing = getSizing(issue2.origin);
        const subject = withDefinite(issue2.origin ?? "value");
        if (issue2.origin === "string") {
          return `${sizing?.shortLabel ?? "\u05E7\u05E6\u05E8"} \u05DE\u05D3\u05D9: ${subject} \u05E6\u05E8\u05D9\u05DB\u05D4 \u05DC\u05D4\u05DB\u05D9\u05DC ${issue2.minimum.toString()} ${sizing?.unit ?? ""} ${issue2.inclusive ? "\u05D0\u05D5 \u05D9\u05D5\u05EA\u05E8" : "\u05DC\u05E4\u05D7\u05D5\u05EA"}`.trim();
        }
        if (issue2.origin === "number") {
          const comparison = issue2.inclusive ? `\u05D2\u05D3\u05D5\u05DC \u05D0\u05D5 \u05E9\u05D5\u05D5\u05D4 \u05DC-${issue2.minimum}` : `\u05D2\u05D3\u05D5\u05DC \u05DE-${issue2.minimum}`;
          return `\u05E7\u05D8\u05DF \u05DE\u05D3\u05D9: ${subject} \u05E6\u05E8\u05D9\u05DA \u05DC\u05D4\u05D9\u05D5\u05EA ${comparison}`;
        }
        if (issue2.origin === "array" || issue2.origin === "set") {
          const verb = issue2.origin === "set" ? "\u05E6\u05E8\u05D9\u05DB\u05D4" : "\u05E6\u05E8\u05D9\u05DA";
          if (issue2.minimum === 1 && issue2.inclusive) {
            const singularPhrase = issue2.origin === "set" ? "\u05DC\u05E4\u05D7\u05D5\u05EA \u05E4\u05E8\u05D9\u05D8 \u05D0\u05D7\u05D3" : "\u05DC\u05E4\u05D7\u05D5\u05EA \u05E4\u05E8\u05D9\u05D8 \u05D0\u05D7\u05D3";
            return `\u05E7\u05D8\u05DF \u05DE\u05D3\u05D9: ${subject} ${verb} \u05DC\u05D4\u05DB\u05D9\u05DC ${singularPhrase}`;
          }
          const comparison = issue2.inclusive ? `${issue2.minimum} ${sizing?.unit ?? ""} \u05D0\u05D5 \u05D9\u05D5\u05EA\u05E8` : `\u05D9\u05D5\u05EA\u05E8 \u05DE-${issue2.minimum} ${sizing?.unit ?? ""}`;
          return `\u05E7\u05D8\u05DF \u05DE\u05D3\u05D9: ${subject} ${verb} \u05DC\u05D4\u05DB\u05D9\u05DC ${comparison}`.trim();
        }
        const adj = issue2.inclusive ? ">=" : ">";
        const be = verbFor(issue2.origin ?? "value");
        if (sizing?.unit) {
          return `${sizing.shortLabel} \u05DE\u05D3\u05D9: ${subject} ${be} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `${sizing?.shortLabel ?? "\u05E7\u05D8\u05DF"} \u05DE\u05D3\u05D9: ${subject} ${be} ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u05D4\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05D7\u05D9\u05D9\u05D1\u05EA \u05DC\u05D4\u05EA\u05D7\u05D9\u05DC \u05D1 "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `\u05D4\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05D7\u05D9\u05D9\u05D1\u05EA \u05DC\u05D4\u05E1\u05EA\u05D9\u05D9\u05DD \u05D1 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u05D4\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05D7\u05D9\u05D9\u05D1\u05EA \u05DC\u05DB\u05DC\u05D5\u05DC "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u05D4\u05DE\u05D7\u05E8\u05D5\u05D6\u05EA \u05D7\u05D9\u05D9\u05D1\u05EA \u05DC\u05D4\u05EA\u05D0\u05D9\u05DD \u05DC\u05EA\u05D1\u05E0\u05D9\u05EA ${_issue.pattern}`;
        const nounEntry = FormatDictionary[_issue.format];
        const noun = nounEntry?.label ?? _issue.format;
        const gender = nounEntry?.gender ?? "m";
        const adjective = gender === "f" ? "\u05EA\u05E7\u05D9\u05E0\u05D4" : "\u05EA\u05E7\u05D9\u05DF";
        return `${noun} \u05DC\u05D0 ${adjective}`;
      }
      case "not_multiple_of":
        return `\u05DE\u05E1\u05E4\u05E8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF: \u05D7\u05D9\u05D9\u05D1 \u05DC\u05D4\u05D9\u05D5\u05EA \u05DE\u05DB\u05E4\u05DC\u05D4 \u05E9\u05DC ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\u05DE\u05E4\u05EA\u05D7${issue2.keys.length > 1 ? "\u05D5\u05EA" : ""} \u05DC\u05D0 \u05DE\u05D6\u05D5\u05D4${issue2.keys.length > 1 ? "\u05D9\u05DD" : "\u05D4"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key": {
        return `\u05E9\u05D3\u05D4 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05D1\u05D0\u05D5\u05D1\u05D9\u05D9\u05E7\u05D8`;
      }
      case "invalid_union":
        return "\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF";
      case "invalid_element": {
        const place = withDefinite(issue2.origin ?? "array");
        return `\u05E2\u05E8\u05DA \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF \u05D1${place}`;
      }
      default:
        return `\u05E7\u05DC\u05D8 \u05DC\u05D0 \u05EA\u05E7\u05D9\u05DF`;
    }
  };
};
function he_default() {
  return {
    localeError: error17()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/hr.js
var error18 = () => {
  const Sizable = {
    string: { unit: "znakova", verb: "imati" },
    file: { unit: "bajtova", verb: "imati" },
    array: { unit: "stavki", verb: "imati" },
    set: { unit: "stavki", verb: "imati" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "unos",
    email: "email adresa",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datum i vrijeme",
    date: "ISO datum",
    time: "ISO vrijeme",
    duration: "ISO trajanje",
    ipv4: "IPv4 adresa",
    ipv6: "IPv6 adresa",
    cidrv4: "IPv4 raspon",
    cidrv6: "IPv6 raspon",
    base64: "base64 kodirani tekst",
    base64url: "base64url kodirani tekst",
    json_string: "JSON tekst",
    e164: "E.164 broj",
    jwt: "JWT",
    template_literal: "unos"
  };
  const TypeDictionary = {
    nan: "NaN",
    string: "tekst",
    number: "broj",
    boolean: "boolean",
    array: "niz",
    object: "objekt",
    set: "skup",
    file: "datoteka",
    date: "datum",
    bigint: "bigint",
    symbol: "simbol",
    undefined: "undefined",
    null: "null",
    function: "funkcija",
    map: "mapa"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Neispravan unos: o\u010Dekuje se instanceof ${issue2.expected}, a primljeno je ${received}`;
        }
        return `Neispravan unos: o\u010Dekuje se ${expected}, a primljeno je ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Neispravna vrijednost: o\u010Dekivano ${stringifyPrimitive(issue2.values[0])}`;
        return `Neispravna opcija: o\u010Dekivano jedno od ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        if (sizing)
          return `Preveliko: o\u010Dekivano da ${origin ?? "vrijednost"} ima ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elemenata"}`;
        return `Preveliko: o\u010Dekivano da ${origin ?? "vrijednost"} bude ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        if (sizing) {
          return `Premalo: o\u010Dekivano da ${origin} ima ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Premalo: o\u010Dekivano da ${origin} bude ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Neispravan tekst: mora zapo\u010Dinjati s "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Neispravan tekst: mora zavr\u0161avati s "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Neispravan tekst: mora sadr\u017Eavati "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Neispravan tekst: mora odgovarati uzorku ${_issue.pattern}`;
        return `Neispravna ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Neispravan broj: mora biti vi\u0161ekratnik od ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Neprepoznat${issue2.keys.length > 1 ? "i klju\u010Devi" : " klju\u010D"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Neispravan klju\u010D u ${TypeDictionary[issue2.origin] ?? issue2.origin}`;
      case "invalid_union":
        return "Neispravan unos";
      case "invalid_element":
        return `Neispravna vrijednost u ${TypeDictionary[issue2.origin] ?? issue2.origin}`;
      default:
        return `Neispravan unos`;
    }
  };
};
function hr_default() {
  return {
    localeError: error18()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/hu.js
var error19 = () => {
  const Sizable = {
    string: { unit: "karakter", verb: "legyen" },
    file: { unit: "byte", verb: "legyen" },
    array: { unit: "elem", verb: "legyen" },
    set: { unit: "elem", verb: "legyen" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "bemenet",
    email: "email c\xEDm",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO id\u0151b\xE9lyeg",
    date: "ISO d\xE1tum",
    time: "ISO id\u0151",
    duration: "ISO id\u0151intervallum",
    ipv4: "IPv4 c\xEDm",
    ipv6: "IPv6 c\xEDm",
    cidrv4: "IPv4 tartom\xE1ny",
    cidrv6: "IPv6 tartom\xE1ny",
    base64: "base64-k\xF3dolt string",
    base64url: "base64url-k\xF3dolt string",
    json_string: "JSON string",
    e164: "E.164 sz\xE1m",
    jwt: "JWT",
    template_literal: "bemenet"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "sz\xE1m",
    array: "t\xF6mb"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\xC9rv\xE9nytelen bemenet: a v\xE1rt \xE9rt\xE9k instanceof ${issue2.expected}, a kapott \xE9rt\xE9k ${received}`;
        }
        return `\xC9rv\xE9nytelen bemenet: a v\xE1rt \xE9rt\xE9k ${expected}, a kapott \xE9rt\xE9k ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\xC9rv\xE9nytelen bemenet: a v\xE1rt \xE9rt\xE9k ${stringifyPrimitive(issue2.values[0])}`;
        return `\xC9rv\xE9nytelen opci\xF3: valamelyik \xE9rt\xE9k v\xE1rt ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `T\xFAl nagy: ${issue2.origin ?? "\xE9rt\xE9k"} m\xE9rete t\xFAl nagy ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elem"}`;
        return `T\xFAl nagy: a bemeneti \xE9rt\xE9k ${issue2.origin ?? "\xE9rt\xE9k"} t\xFAl nagy: ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `T\xFAl kicsi: a bemeneti \xE9rt\xE9k ${issue2.origin} m\xE9rete t\xFAl kicsi ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `T\xFAl kicsi: a bemeneti \xE9rt\xE9k ${issue2.origin} t\xFAl kicsi ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\xC9rv\xE9nytelen string: "${_issue.prefix}" \xE9rt\xE9kkel kell kezd\u0151dnie`;
        if (_issue.format === "ends_with")
          return `\xC9rv\xE9nytelen string: "${_issue.suffix}" \xE9rt\xE9kkel kell v\xE9gz\u0151dnie`;
        if (_issue.format === "includes")
          return `\xC9rv\xE9nytelen string: "${_issue.includes}" \xE9rt\xE9ket kell tartalmaznia`;
        if (_issue.format === "regex")
          return `\xC9rv\xE9nytelen string: ${_issue.pattern} mint\xE1nak kell megfelelnie`;
        return `\xC9rv\xE9nytelen ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\xC9rv\xE9nytelen sz\xE1m: ${issue2.divisor} t\xF6bbsz\xF6r\xF6s\xE9nek kell lennie`;
      case "unrecognized_keys":
        return `Ismeretlen kulcs${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\xC9rv\xE9nytelen kulcs ${issue2.origin}`;
      case "invalid_union":
        return "\xC9rv\xE9nytelen bemenet";
      case "invalid_element":
        return `\xC9rv\xE9nytelen \xE9rt\xE9k: ${issue2.origin}`;
      default:
        return `\xC9rv\xE9nytelen bemenet`;
    }
  };
};
function hu_default() {
  return {
    localeError: error19()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/hy.js
function getArmenianPlural(count, one, many) {
  return Math.abs(count) === 1 ? one : many;
}
function withDefiniteArticle(word) {
  if (!word)
    return "";
  const vowels = ["\u0561", "\u0565", "\u0568", "\u056B", "\u0578", "\u0578\u0582", "\u0585"];
  const lastChar = word[word.length - 1];
  return word + (vowels.includes(lastChar) ? "\u0576" : "\u0568");
}
var error20 = () => {
  const Sizable = {
    string: {
      unit: {
        one: "\u0576\u0577\u0561\u0576",
        many: "\u0576\u0577\u0561\u0576\u0576\u0565\u0580"
      },
      verb: "\u0578\u0582\u0576\u0565\u0576\u0561\u056C"
    },
    file: {
      unit: {
        one: "\u0562\u0561\u0575\u0569",
        many: "\u0562\u0561\u0575\u0569\u0565\u0580"
      },
      verb: "\u0578\u0582\u0576\u0565\u0576\u0561\u056C"
    },
    array: {
      unit: {
        one: "\u057F\u0561\u0580\u0580",
        many: "\u057F\u0561\u0580\u0580\u0565\u0580"
      },
      verb: "\u0578\u0582\u0576\u0565\u0576\u0561\u056C"
    },
    set: {
      unit: {
        one: "\u057F\u0561\u0580\u0580",
        many: "\u057F\u0561\u0580\u0580\u0565\u0580"
      },
      verb: "\u0578\u0582\u0576\u0565\u0576\u0561\u056C"
    }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0574\u0578\u0582\u057F\u0584",
    email: "\u0567\u056C. \u0570\u0561\u057D\u0581\u0565",
    url: "URL",
    emoji: "\u0567\u0574\u0578\u057B\u056B",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \u0561\u0574\u057D\u0561\u0569\u056B\u057E \u0587 \u056A\u0561\u0574",
    date: "ISO \u0561\u0574\u057D\u0561\u0569\u056B\u057E",
    time: "ISO \u056A\u0561\u0574",
    duration: "ISO \u057F\u0587\u0578\u0572\u0578\u0582\u0569\u0575\u0578\u0582\u0576",
    ipv4: "IPv4 \u0570\u0561\u057D\u0581\u0565",
    ipv6: "IPv6 \u0570\u0561\u057D\u0581\u0565",
    cidrv4: "IPv4 \u0574\u056B\u057B\u0561\u056F\u0561\u0575\u0584",
    cidrv6: "IPv6 \u0574\u056B\u057B\u0561\u056F\u0561\u0575\u0584",
    base64: "base64 \u0571\u0587\u0561\u0579\u0561\u0583\u0578\u057E \u057F\u0578\u0572",
    base64url: "base64url \u0571\u0587\u0561\u0579\u0561\u0583\u0578\u057E \u057F\u0578\u0572",
    json_string: "JSON \u057F\u0578\u0572",
    e164: "E.164 \u0570\u0561\u0574\u0561\u0580",
    jwt: "JWT",
    template_literal: "\u0574\u0578\u0582\u057F\u0584"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0569\u056B\u057E",
    array: "\u0566\u0561\u0576\u0563\u057E\u0561\u056E"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u054D\u056D\u0561\u056C \u0574\u0578\u0582\u057F\u0584\u0561\u0563\u0580\u0578\u0582\u0574\u2024 \u057D\u057A\u0561\u057D\u057E\u0578\u0582\u0574 \u0567\u0580 instanceof ${issue2.expected}, \u057D\u057F\u0561\u0581\u057E\u0565\u056C \u0567 ${received}`;
        }
        return `\u054D\u056D\u0561\u056C \u0574\u0578\u0582\u057F\u0584\u0561\u0563\u0580\u0578\u0582\u0574\u2024 \u057D\u057A\u0561\u057D\u057E\u0578\u0582\u0574 \u0567\u0580 ${expected}, \u057D\u057F\u0561\u0581\u057E\u0565\u056C \u0567 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u054D\u056D\u0561\u056C \u0574\u0578\u0582\u057F\u0584\u0561\u0563\u0580\u0578\u0582\u0574\u2024 \u057D\u057A\u0561\u057D\u057E\u0578\u0582\u0574 \u0567\u0580 ${stringifyPrimitive(issue2.values[1])}`;
        return `\u054D\u056D\u0561\u056C \u057F\u0561\u0580\u0562\u0565\u0580\u0561\u056F\u2024 \u057D\u057A\u0561\u057D\u057E\u0578\u0582\u0574 \u0567\u0580 \u0570\u0565\u057F\u0587\u0575\u0561\u056C\u0576\u0565\u0580\u056B\u0581 \u0574\u0565\u056F\u0568\u055D ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          const maxValue = Number(issue2.maximum);
          const unit = getArmenianPlural(maxValue, sizing.unit.one, sizing.unit.many);
          return `\u0549\u0561\u0583\u0561\u0566\u0561\u0576\u0581 \u0574\u0565\u056E \u0561\u0580\u056A\u0565\u0584\u2024 \u057D\u057A\u0561\u057D\u057E\u0578\u0582\u0574 \u0567, \u0578\u0580 ${withDefiniteArticle(issue2.origin ?? "\u0561\u0580\u056A\u0565\u0584")} \u056F\u0578\u0582\u0576\u0565\u0576\u0561 ${adj}${issue2.maximum.toString()} ${unit}`;
        }
        return `\u0549\u0561\u0583\u0561\u0566\u0561\u0576\u0581 \u0574\u0565\u056E \u0561\u0580\u056A\u0565\u0584\u2024 \u057D\u057A\u0561\u057D\u057E\u0578\u0582\u0574 \u0567, \u0578\u0580 ${withDefiniteArticle(issue2.origin ?? "\u0561\u0580\u056A\u0565\u0584")} \u056C\u056B\u0576\u056B ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          const minValue = Number(issue2.minimum);
          const unit = getArmenianPlural(minValue, sizing.unit.one, sizing.unit.many);
          return `\u0549\u0561\u0583\u0561\u0566\u0561\u0576\u0581 \u0583\u0578\u0584\u0580 \u0561\u0580\u056A\u0565\u0584\u2024 \u057D\u057A\u0561\u057D\u057E\u0578\u0582\u0574 \u0567, \u0578\u0580 ${withDefiniteArticle(issue2.origin)} \u056F\u0578\u0582\u0576\u0565\u0576\u0561 ${adj}${issue2.minimum.toString()} ${unit}`;
        }
        return `\u0549\u0561\u0583\u0561\u0566\u0561\u0576\u0581 \u0583\u0578\u0584\u0580 \u0561\u0580\u056A\u0565\u0584\u2024 \u057D\u057A\u0561\u057D\u057E\u0578\u0582\u0574 \u0567, \u0578\u0580 ${withDefiniteArticle(issue2.origin)} \u056C\u056B\u0576\u056B ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u054D\u056D\u0561\u056C \u057F\u0578\u0572\u2024 \u057A\u0565\u057F\u0584 \u0567 \u057D\u056F\u057D\u057E\u056B "${_issue.prefix}"-\u0578\u057E`;
        if (_issue.format === "ends_with")
          return `\u054D\u056D\u0561\u056C \u057F\u0578\u0572\u2024 \u057A\u0565\u057F\u0584 \u0567 \u0561\u057E\u0561\u0580\u057F\u057E\u056B "${_issue.suffix}"-\u0578\u057E`;
        if (_issue.format === "includes")
          return `\u054D\u056D\u0561\u056C \u057F\u0578\u0572\u2024 \u057A\u0565\u057F\u0584 \u0567 \u057A\u0561\u0580\u0578\u0582\u0576\u0561\u056F\u056B "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u054D\u056D\u0561\u056C \u057F\u0578\u0572\u2024 \u057A\u0565\u057F\u0584 \u0567 \u0570\u0561\u0574\u0561\u057A\u0561\u057F\u0561\u057D\u056D\u0561\u0576\u056B ${_issue.pattern} \u0571\u0587\u0561\u0579\u0561\u0583\u056B\u0576`;
        return `\u054D\u056D\u0561\u056C ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u054D\u056D\u0561\u056C \u0569\u056B\u057E\u2024 \u057A\u0565\u057F\u0584 \u0567 \u0562\u0561\u0566\u0574\u0561\u057A\u0561\u057F\u056B\u056F \u056C\u056B\u0576\u056B ${issue2.divisor}-\u056B`;
      case "unrecognized_keys":
        return `\u0549\u0573\u0561\u0576\u0561\u0579\u057E\u0561\u056E \u0562\u0561\u0576\u0561\u056C\u056B${issue2.keys.length > 1 ? "\u0576\u0565\u0580" : ""}. ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u054D\u056D\u0561\u056C \u0562\u0561\u0576\u0561\u056C\u056B ${withDefiniteArticle(issue2.origin)}-\u0578\u0582\u0574`;
      case "invalid_union":
        return "\u054D\u056D\u0561\u056C \u0574\u0578\u0582\u057F\u0584\u0561\u0563\u0580\u0578\u0582\u0574";
      case "invalid_element":
        return `\u054D\u056D\u0561\u056C \u0561\u0580\u056A\u0565\u0584 ${withDefiniteArticle(issue2.origin)}-\u0578\u0582\u0574`;
      default:
        return `\u054D\u056D\u0561\u056C \u0574\u0578\u0582\u057F\u0584\u0561\u0563\u0580\u0578\u0582\u0574`;
    }
  };
};
function hy_default() {
  return {
    localeError: error20()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/id.js
var error21 = () => {
  const Sizable = {
    string: { unit: "karakter", verb: "memiliki" },
    file: { unit: "byte", verb: "memiliki" },
    array: { unit: "item", verb: "memiliki" },
    set: { unit: "item", verb: "memiliki" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "alamat email",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "tanggal dan waktu format ISO",
    date: "tanggal format ISO",
    time: "jam format ISO",
    duration: "durasi format ISO",
    ipv4: "alamat IPv4",
    ipv6: "alamat IPv6",
    cidrv4: "rentang alamat IPv4",
    cidrv6: "rentang alamat IPv6",
    base64: "string dengan enkode base64",
    base64url: "string dengan enkode base64url",
    json_string: "string JSON",
    e164: "angka E.164",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Input tidak valid: diharapkan instanceof ${issue2.expected}, diterima ${received}`;
        }
        return `Input tidak valid: diharapkan ${expected}, diterima ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Input tidak valid: diharapkan ${stringifyPrimitive(issue2.values[0])}`;
        return `Pilihan tidak valid: diharapkan salah satu dari ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Terlalu besar: diharapkan ${issue2.origin ?? "value"} memiliki ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elemen"}`;
        return `Terlalu besar: diharapkan ${issue2.origin ?? "value"} menjadi ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Terlalu kecil: diharapkan ${issue2.origin} memiliki ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Terlalu kecil: diharapkan ${issue2.origin} menjadi ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `String tidak valid: harus dimulai dengan "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `String tidak valid: harus berakhir dengan "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `String tidak valid: harus menyertakan "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `String tidak valid: harus sesuai pola ${_issue.pattern}`;
        return `${FormatDictionary[_issue.format] ?? issue2.format} tidak valid`;
      }
      case "not_multiple_of":
        return `Angka tidak valid: harus kelipatan dari ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Kunci tidak dikenali ${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Kunci tidak valid di ${issue2.origin}`;
      case "invalid_union":
        return "Input tidak valid";
      case "invalid_element":
        return `Nilai tidak valid di ${issue2.origin}`;
      default:
        return `Input tidak valid`;
    }
  };
};
function id_default() {
  return {
    localeError: error21()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/is.js
var error22 = () => {
  const Sizable = {
    string: { unit: "stafi", verb: "a\xF0 hafa" },
    file: { unit: "b\xE6ti", verb: "a\xF0 hafa" },
    array: { unit: "hluti", verb: "a\xF0 hafa" },
    set: { unit: "hluti", verb: "a\xF0 hafa" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "gildi",
    email: "netfang",
    url: "vefsl\xF3\xF0",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO dagsetning og t\xEDmi",
    date: "ISO dagsetning",
    time: "ISO t\xEDmi",
    duration: "ISO t\xEDmalengd",
    ipv4: "IPv4 address",
    ipv6: "IPv6 address",
    cidrv4: "IPv4 range",
    cidrv6: "IPv6 range",
    base64: "base64-encoded strengur",
    base64url: "base64url-encoded strengur",
    json_string: "JSON strengur",
    e164: "E.164 t\xF6lugildi",
    jwt: "JWT",
    template_literal: "gildi"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "n\xFAmer",
    array: "fylki"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Rangt gildi: \xDE\xFA sl\xF3st inn ${received} \xFEar sem \xE1 a\xF0 vera instanceof ${issue2.expected}`;
        }
        return `Rangt gildi: \xDE\xFA sl\xF3st inn ${received} \xFEar sem \xE1 a\xF0 vera ${expected}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Rangt gildi: gert r\xE1\xF0 fyrir ${stringifyPrimitive(issue2.values[0])}`;
        return `\xD3gilt val: m\xE1 vera eitt af eftirfarandi ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Of st\xF3rt: gert er r\xE1\xF0 fyrir a\xF0 ${issue2.origin ?? "gildi"} hafi ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "hluti"}`;
        return `Of st\xF3rt: gert er r\xE1\xF0 fyrir a\xF0 ${issue2.origin ?? "gildi"} s\xE9 ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Of l\xEDti\xF0: gert er r\xE1\xF0 fyrir a\xF0 ${issue2.origin} hafi ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Of l\xEDti\xF0: gert er r\xE1\xF0 fyrir a\xF0 ${issue2.origin} s\xE9 ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\xD3gildur strengur: ver\xF0ur a\xF0 byrja \xE1 "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `\xD3gildur strengur: ver\xF0ur a\xF0 enda \xE1 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\xD3gildur strengur: ver\xF0ur a\xF0 innihalda "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\xD3gildur strengur: ver\xF0ur a\xF0 fylgja mynstri ${_issue.pattern}`;
        return `Rangt ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `R\xF6ng tala: ver\xF0ur a\xF0 vera margfeldi af ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\xD3\xFEekkt ${issue2.keys.length > 1 ? "ir lyklar" : "ur lykill"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Rangur lykill \xED ${issue2.origin}`;
      case "invalid_union":
        return "Rangt gildi";
      case "invalid_element":
        return `Rangt gildi \xED ${issue2.origin}`;
      default:
        return `Rangt gildi`;
    }
  };
};
function is_default() {
  return {
    localeError: error22()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/it.js
var error23 = () => {
  const Sizable = {
    string: { unit: "caratteri", verb: "avere" },
    file: { unit: "byte", verb: "avere" },
    array: { unit: "elementi", verb: "avere" },
    set: { unit: "elementi", verb: "avere" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "indirizzo email",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "data e ora ISO",
    date: "data ISO",
    time: "ora ISO",
    duration: "durata ISO",
    ipv4: "indirizzo IPv4",
    ipv6: "indirizzo IPv6",
    cidrv4: "intervallo IPv4",
    cidrv6: "intervallo IPv6",
    base64: "stringa codificata in base64",
    base64url: "URL codificata in base64",
    json_string: "stringa JSON",
    e164: "numero E.164",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "numero",
    array: "vettore"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Input non valido: atteso instanceof ${issue2.expected}, ricevuto ${received}`;
        }
        return `Input non valido: atteso ${expected}, ricevuto ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Input non valido: atteso ${stringifyPrimitive(issue2.values[0])}`;
        return `Opzione non valida: atteso uno tra ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Troppo grande: ${issue2.origin ?? "valore"} deve avere ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementi"}`;
        return `Troppo grande: ${issue2.origin ?? "valore"} deve essere ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Troppo piccolo: ${issue2.origin} deve avere ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Troppo piccolo: ${issue2.origin} deve essere ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Stringa non valida: deve iniziare con "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Stringa non valida: deve terminare con "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Stringa non valida: deve includere "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Stringa non valida: deve corrispondere al pattern ${_issue.pattern}`;
        return `Input non valido: ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Numero non valido: deve essere un multiplo di ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Chiav${issue2.keys.length > 1 ? "i" : "e"} non riconosciut${issue2.keys.length > 1 ? "e" : "a"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Chiave non valida in ${issue2.origin}`;
      case "invalid_union":
        return "Input non valido";
      case "invalid_element":
        return `Valore non valido in ${issue2.origin}`;
      default:
        return `Input non valido`;
    }
  };
};
function it_default() {
  return {
    localeError: error23()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ja.js
var error24 = () => {
  const Sizable = {
    string: { unit: "\u6587\u5B57", verb: "\u3067\u3042\u308B" },
    file: { unit: "\u30D0\u30A4\u30C8", verb: "\u3067\u3042\u308B" },
    array: { unit: "\u8981\u7D20", verb: "\u3067\u3042\u308B" },
    set: { unit: "\u8981\u7D20", verb: "\u3067\u3042\u308B" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u5165\u529B\u5024",
    email: "\u30E1\u30FC\u30EB\u30A2\u30C9\u30EC\u30B9",
    url: "URL",
    emoji: "\u7D75\u6587\u5B57",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO\u65E5\u6642",
    date: "ISO\u65E5\u4ED8",
    time: "ISO\u6642\u523B",
    duration: "ISO\u671F\u9593",
    ipv4: "IPv4\u30A2\u30C9\u30EC\u30B9",
    ipv6: "IPv6\u30A2\u30C9\u30EC\u30B9",
    cidrv4: "IPv4\u7BC4\u56F2",
    cidrv6: "IPv6\u7BC4\u56F2",
    base64: "base64\u30A8\u30F3\u30B3\u30FC\u30C9\u6587\u5B57\u5217",
    base64url: "base64url\u30A8\u30F3\u30B3\u30FC\u30C9\u6587\u5B57\u5217",
    json_string: "JSON\u6587\u5B57\u5217",
    e164: "E.164\u756A\u53F7",
    jwt: "JWT",
    template_literal: "\u5165\u529B\u5024"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u6570\u5024",
    array: "\u914D\u5217"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u7121\u52B9\u306A\u5165\u529B: instanceof ${issue2.expected}\u304C\u671F\u5F85\u3055\u308C\u307E\u3057\u305F\u304C\u3001${received}\u304C\u5165\u529B\u3055\u308C\u307E\u3057\u305F`;
        }
        return `\u7121\u52B9\u306A\u5165\u529B: ${expected}\u304C\u671F\u5F85\u3055\u308C\u307E\u3057\u305F\u304C\u3001${received}\u304C\u5165\u529B\u3055\u308C\u307E\u3057\u305F`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u7121\u52B9\u306A\u5165\u529B: ${stringifyPrimitive(issue2.values[0])}\u304C\u671F\u5F85\u3055\u308C\u307E\u3057\u305F`;
        return `\u7121\u52B9\u306A\u9078\u629E: ${joinValues(issue2.values, "\u3001")}\u306E\u3044\u305A\u308C\u304B\u3067\u3042\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
      case "too_big": {
        const adj = issue2.inclusive ? "\u4EE5\u4E0B\u3067\u3042\u308B" : "\u3088\u308A\u5C0F\u3055\u3044";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u5927\u304D\u3059\u304E\u308B\u5024: ${issue2.origin ?? "\u5024"}\u306F${issue2.maximum.toString()}${sizing.unit ?? "\u8981\u7D20"}${adj}\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
        return `\u5927\u304D\u3059\u304E\u308B\u5024: ${issue2.origin ?? "\u5024"}\u306F${issue2.maximum.toString()}${adj}\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? "\u4EE5\u4E0A\u3067\u3042\u308B" : "\u3088\u308A\u5927\u304D\u3044";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u5C0F\u3055\u3059\u304E\u308B\u5024: ${issue2.origin}\u306F${issue2.minimum.toString()}${sizing.unit}${adj}\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
        return `\u5C0F\u3055\u3059\u304E\u308B\u5024: ${issue2.origin}\u306F${issue2.minimum.toString()}${adj}\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u7121\u52B9\u306A\u6587\u5B57\u5217: "${_issue.prefix}"\u3067\u59CB\u307E\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
        if (_issue.format === "ends_with")
          return `\u7121\u52B9\u306A\u6587\u5B57\u5217: "${_issue.suffix}"\u3067\u7D42\u308F\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
        if (_issue.format === "includes")
          return `\u7121\u52B9\u306A\u6587\u5B57\u5217: "${_issue.includes}"\u3092\u542B\u3080\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
        if (_issue.format === "regex")
          return `\u7121\u52B9\u306A\u6587\u5B57\u5217: \u30D1\u30BF\u30FC\u30F3${_issue.pattern}\u306B\u4E00\u81F4\u3059\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
        return `\u7121\u52B9\u306A${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u7121\u52B9\u306A\u6570\u5024: ${issue2.divisor}\u306E\u500D\u6570\u3067\u3042\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059`;
      case "unrecognized_keys":
        return `\u8A8D\u8B58\u3055\u308C\u3066\u3044\u306A\u3044\u30AD\u30FC${issue2.keys.length > 1 ? "\u7FA4" : ""}: ${joinValues(issue2.keys, "\u3001")}`;
      case "invalid_key":
        return `${issue2.origin}\u5185\u306E\u7121\u52B9\u306A\u30AD\u30FC`;
      case "invalid_union":
        return "\u7121\u52B9\u306A\u5165\u529B";
      case "invalid_element":
        return `${issue2.origin}\u5185\u306E\u7121\u52B9\u306A\u5024`;
      default:
        return `\u7121\u52B9\u306A\u5165\u529B`;
    }
  };
};
function ja_default() {
  return {
    localeError: error24()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ka.js
var error25 = () => {
  const Sizable = {
    string: { unit: "\u10E1\u10D8\u10DB\u10D1\u10DD\u10DA\u10DD", verb: "\u10E3\u10DC\u10D3\u10D0 \u10E8\u10D4\u10D8\u10EA\u10D0\u10D5\u10D3\u10D4\u10E1" },
    file: { unit: "\u10D1\u10D0\u10D8\u10E2\u10D8", verb: "\u10E3\u10DC\u10D3\u10D0 \u10E8\u10D4\u10D8\u10EA\u10D0\u10D5\u10D3\u10D4\u10E1" },
    array: { unit: "\u10D4\u10DA\u10D4\u10DB\u10D4\u10DC\u10E2\u10D8", verb: "\u10E3\u10DC\u10D3\u10D0 \u10E8\u10D4\u10D8\u10EA\u10D0\u10D5\u10D3\u10D4\u10E1" },
    set: { unit: "\u10D4\u10DA\u10D4\u10DB\u10D4\u10DC\u10E2\u10D8", verb: "\u10E3\u10DC\u10D3\u10D0 \u10E8\u10D4\u10D8\u10EA\u10D0\u10D5\u10D3\u10D4\u10E1" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u10E8\u10D4\u10E7\u10D5\u10D0\u10DC\u10D0",
    email: "\u10D4\u10DA-\u10E4\u10DD\u10E1\u10E2\u10D8\u10E1 \u10DB\u10D8\u10E1\u10D0\u10DB\u10D0\u10E0\u10D7\u10D8",
    url: "URL",
    emoji: "\u10D4\u10DB\u10DD\u10EF\u10D8",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "\u10D7\u10D0\u10E0\u10D8\u10E6\u10D8-\u10D3\u10E0\u10DD",
    date: "\u10D7\u10D0\u10E0\u10D8\u10E6\u10D8",
    time: "\u10D3\u10E0\u10DD",
    duration: "\u10EE\u10D0\u10DC\u10D2\u10E0\u10EB\u10DA\u10D8\u10D5\u10DD\u10D1\u10D0",
    ipv4: "IPv4 \u10DB\u10D8\u10E1\u10D0\u10DB\u10D0\u10E0\u10D7\u10D8",
    ipv6: "IPv6 \u10DB\u10D8\u10E1\u10D0\u10DB\u10D0\u10E0\u10D7\u10D8",
    cidrv4: "IPv4 \u10D3\u10D8\u10D0\u10DE\u10D0\u10D6\u10DD\u10DC\u10D8",
    cidrv6: "IPv6 \u10D3\u10D8\u10D0\u10DE\u10D0\u10D6\u10DD\u10DC\u10D8",
    base64: "base64-\u10D9\u10DD\u10D3\u10D8\u10E0\u10D4\u10D1\u10E3\u10DA\u10D8 \u10D5\u10D4\u10DA\u10D8",
    base64url: "base64url-\u10D9\u10DD\u10D3\u10D8\u10E0\u10D4\u10D1\u10E3\u10DA\u10D8 \u10D5\u10D4\u10DA\u10D8",
    json_string: "JSON \u10D5\u10D4\u10DA\u10D8",
    e164: "E.164 \u10DC\u10DD\u10DB\u10D4\u10E0\u10D8",
    jwt: "JWT",
    template_literal: "\u10E8\u10D4\u10E7\u10D5\u10D0\u10DC\u10D0"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u10E0\u10D8\u10EA\u10EE\u10D5\u10D8",
    string: "\u10D5\u10D4\u10DA\u10D8",
    boolean: "\u10D1\u10E3\u10DA\u10D4\u10D0\u10DC\u10D8",
    function: "\u10E4\u10E3\u10DC\u10E5\u10EA\u10D8\u10D0",
    array: "\u10DB\u10D0\u10E1\u10D8\u10D5\u10D8"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10E8\u10D4\u10E7\u10D5\u10D0\u10DC\u10D0: \u10DB\u10DD\u10E1\u10D0\u10DA\u10DD\u10D3\u10DC\u10D4\u10DA\u10D8 instanceof ${issue2.expected}, \u10DB\u10D8\u10E6\u10D4\u10D1\u10E3\u10DA\u10D8 ${received}`;
        }
        return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10E8\u10D4\u10E7\u10D5\u10D0\u10DC\u10D0: \u10DB\u10DD\u10E1\u10D0\u10DA\u10DD\u10D3\u10DC\u10D4\u10DA\u10D8 ${expected}, \u10DB\u10D8\u10E6\u10D4\u10D1\u10E3\u10DA\u10D8 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10E8\u10D4\u10E7\u10D5\u10D0\u10DC\u10D0: \u10DB\u10DD\u10E1\u10D0\u10DA\u10DD\u10D3\u10DC\u10D4\u10DA\u10D8 ${stringifyPrimitive(issue2.values[0])}`;
        return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10D5\u10D0\u10E0\u10D8\u10D0\u10DC\u10E2\u10D8: \u10DB\u10DD\u10E1\u10D0\u10DA\u10DD\u10D3\u10DC\u10D4\u10DA\u10D8\u10D0 \u10D4\u10E0\u10D7-\u10D4\u10E0\u10D7\u10D8 ${joinValues(issue2.values, "|")}-\u10D3\u10D0\u10DC`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u10D6\u10D4\u10D3\u10DB\u10D4\u10E2\u10D0\u10D3 \u10D3\u10D8\u10D3\u10D8: \u10DB\u10DD\u10E1\u10D0\u10DA\u10DD\u10D3\u10DC\u10D4\u10DA\u10D8 ${issue2.origin ?? "\u10DB\u10DC\u10D8\u10E8\u10D5\u10DC\u10D4\u10DA\u10DD\u10D1\u10D0"} ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit}`;
        return `\u10D6\u10D4\u10D3\u10DB\u10D4\u10E2\u10D0\u10D3 \u10D3\u10D8\u10D3\u10D8: \u10DB\u10DD\u10E1\u10D0\u10DA\u10DD\u10D3\u10DC\u10D4\u10DA\u10D8 ${issue2.origin ?? "\u10DB\u10DC\u10D8\u10E8\u10D5\u10DC\u10D4\u10DA\u10DD\u10D1\u10D0"} \u10D8\u10E7\u10DD\u10E1 ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u10D6\u10D4\u10D3\u10DB\u10D4\u10E2\u10D0\u10D3 \u10DE\u10D0\u10E2\u10D0\u10E0\u10D0: \u10DB\u10DD\u10E1\u10D0\u10DA\u10DD\u10D3\u10DC\u10D4\u10DA\u10D8 ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u10D6\u10D4\u10D3\u10DB\u10D4\u10E2\u10D0\u10D3 \u10DE\u10D0\u10E2\u10D0\u10E0\u10D0: \u10DB\u10DD\u10E1\u10D0\u10DA\u10DD\u10D3\u10DC\u10D4\u10DA\u10D8 ${issue2.origin} \u10D8\u10E7\u10DD\u10E1 ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10D5\u10D4\u10DA\u10D8: \u10E3\u10DC\u10D3\u10D0 \u10D8\u10EC\u10E7\u10D4\u10D1\u10DD\u10D3\u10D4\u10E1 "${_issue.prefix}"-\u10D8\u10D7`;
        }
        if (_issue.format === "ends_with")
          return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10D5\u10D4\u10DA\u10D8: \u10E3\u10DC\u10D3\u10D0 \u10DB\u10D7\u10D0\u10D5\u10E0\u10D3\u10D4\u10D1\u10DD\u10D3\u10D4\u10E1 "${_issue.suffix}"-\u10D8\u10D7`;
        if (_issue.format === "includes")
          return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10D5\u10D4\u10DA\u10D8: \u10E3\u10DC\u10D3\u10D0 \u10E8\u10D4\u10D8\u10EA\u10D0\u10D5\u10D3\u10D4\u10E1 "${_issue.includes}"-\u10E1`;
        if (_issue.format === "regex")
          return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10D5\u10D4\u10DA\u10D8: \u10E3\u10DC\u10D3\u10D0 \u10E8\u10D4\u10D4\u10E1\u10D0\u10D1\u10D0\u10DB\u10D4\u10D1\u10DD\u10D3\u10D4\u10E1 \u10E8\u10D0\u10D1\u10DA\u10DD\u10DC\u10E1 ${_issue.pattern}`;
        return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10E0\u10D8\u10EA\u10EE\u10D5\u10D8: \u10E3\u10DC\u10D3\u10D0 \u10D8\u10E7\u10DD\u10E1 ${issue2.divisor}-\u10D8\u10E1 \u10EF\u10D4\u10E0\u10D0\u10D3\u10D8`;
      case "unrecognized_keys":
        return `\u10E3\u10EA\u10DC\u10DD\u10D1\u10D8 \u10D2\u10D0\u10E1\u10D0\u10E6\u10D4\u10D1${issue2.keys.length > 1 ? "\u10D4\u10D1\u10D8" : "\u10D8"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10D2\u10D0\u10E1\u10D0\u10E6\u10D4\u10D1\u10D8 ${issue2.origin}-\u10E8\u10D8`;
      case "invalid_union":
        return "\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10E8\u10D4\u10E7\u10D5\u10D0\u10DC\u10D0";
      case "invalid_element":
        return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10DB\u10DC\u10D8\u10E8\u10D5\u10DC\u10D4\u10DA\u10DD\u10D1\u10D0 ${issue2.origin}-\u10E8\u10D8`;
      default:
        return `\u10D0\u10E0\u10D0\u10E1\u10EC\u10DD\u10E0\u10D8 \u10E8\u10D4\u10E7\u10D5\u10D0\u10DC\u10D0`;
    }
  };
};
function ka_default() {
  return {
    localeError: error25()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/km.js
var error26 = () => {
  const Sizable = {
    string: { unit: "\u178F\u17BD\u17A2\u1780\u17D2\u179F\u179A", verb: "\u1782\u17BD\u179A\u1798\u17B6\u1793" },
    file: { unit: "\u1794\u17C3", verb: "\u1782\u17BD\u179A\u1798\u17B6\u1793" },
    array: { unit: "\u1792\u17B6\u178F\u17BB", verb: "\u1782\u17BD\u179A\u1798\u17B6\u1793" },
    set: { unit: "\u1792\u17B6\u178F\u17BB", verb: "\u1782\u17BD\u179A\u1798\u17B6\u1793" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B",
    email: "\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793\u17A2\u17CA\u17B8\u1798\u17C2\u179B",
    url: "URL",
    emoji: "\u179F\u1789\u17D2\u1789\u17B6\u17A2\u17B6\u179A\u1798\u17D2\u1798\u178E\u17CD",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "\u1780\u17B6\u179B\u1794\u179A\u17B7\u1785\u17D2\u1786\u17C1\u1791 \u1793\u17B7\u1784\u1798\u17C9\u17C4\u1784 ISO",
    date: "\u1780\u17B6\u179B\u1794\u179A\u17B7\u1785\u17D2\u1786\u17C1\u1791 ISO",
    time: "\u1798\u17C9\u17C4\u1784 ISO",
    duration: "\u179A\u1799\u17C8\u1796\u17C1\u179B ISO",
    ipv4: "\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793 IPv4",
    ipv6: "\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793 IPv6",
    cidrv4: "\u178A\u17C2\u1793\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793 IPv4",
    cidrv6: "\u178A\u17C2\u1793\u17A2\u17B6\u179F\u1799\u178A\u17D2\u178B\u17B6\u1793 IPv6",
    base64: "\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u17A2\u17CA\u17B7\u1780\u17BC\u178A base64",
    base64url: "\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u17A2\u17CA\u17B7\u1780\u17BC\u178A base64url",
    json_string: "\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A JSON",
    e164: "\u179B\u17C1\u1781 E.164",
    jwt: "JWT",
    template_literal: "\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u179B\u17C1\u1781",
    array: "\u17A2\u17B6\u179A\u17C1 (Array)",
    null: "\u1782\u17D2\u1798\u17B6\u1793\u178F\u1798\u17D2\u179B\u17C3 (null)"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A instanceof ${issue2.expected} \u1794\u17C9\u17BB\u1793\u17D2\u178F\u17C2\u1791\u1791\u17BD\u179B\u1794\u17B6\u1793 ${received}`;
        }
        return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${expected} \u1794\u17C9\u17BB\u1793\u17D2\u178F\u17C2\u1791\u1791\u17BD\u179B\u1794\u17B6\u1793 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1794\u1789\u17D2\u1785\u17BC\u179B\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${stringifyPrimitive(issue2.values[0])}`;
        return `\u1787\u1798\u17D2\u179A\u17BE\u179F\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1787\u17B6\u1798\u17BD\u1799\u1780\u17D2\u1793\u17BB\u1784\u1785\u17C6\u178E\u17C4\u1798 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u1792\u17C6\u1796\u17C1\u1780\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.origin ?? "\u178F\u1798\u17D2\u179B\u17C3"} ${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "\u1792\u17B6\u178F\u17BB"}`;
        return `\u1792\u17C6\u1796\u17C1\u1780\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.origin ?? "\u178F\u1798\u17D2\u179B\u17C3"} ${adj} ${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u178F\u17BC\u1785\u1796\u17C1\u1780\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.origin} ${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u178F\u17BC\u1785\u1796\u17C1\u1780\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1780\u17B6\u179A ${issue2.origin} ${adj} ${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1785\u17B6\u1794\u17CB\u1795\u17D2\u178F\u17BE\u1798\u178A\u17C4\u1799 "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1794\u1789\u17D2\u1785\u1794\u17CB\u178A\u17C4\u1799 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u1798\u17B6\u1793 "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u1781\u17D2\u179F\u17C2\u17A2\u1780\u17D2\u179F\u179A\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u178F\u17C2\u1795\u17D2\u1782\u17BC\u1795\u17D2\u1782\u1784\u1793\u17B9\u1784\u1791\u1798\u17D2\u179A\u1784\u17CB\u178A\u17C2\u179B\u1794\u17B6\u1793\u1780\u17C6\u178E\u178F\u17CB ${_issue.pattern}`;
        return `\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u179B\u17C1\u1781\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u17D6 \u178F\u17D2\u179A\u17BC\u179C\u178F\u17C2\u1787\u17B6\u1796\u17A0\u17BB\u1782\u17BB\u178E\u1793\u17C3 ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\u179A\u1780\u1783\u17BE\u1789\u179F\u17C4\u1798\u17B7\u1793\u179F\u17D2\u1782\u17B6\u179B\u17CB\u17D6 ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u179F\u17C4\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u1793\u17C5\u1780\u17D2\u1793\u17BB\u1784 ${issue2.origin}`;
      case "invalid_union":
        return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C`;
      case "invalid_element":
        return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C\u1793\u17C5\u1780\u17D2\u1793\u17BB\u1784 ${issue2.origin}`;
      default:
        return `\u1791\u17B7\u1793\u17D2\u1793\u1793\u17D0\u1799\u1798\u17B7\u1793\u178F\u17D2\u179A\u17B9\u1798\u178F\u17D2\u179A\u17BC\u179C`;
    }
  };
};
function km_default() {
  return {
    localeError: error26()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/kh.js
function kh_default() {
  return km_default();
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ko.js
var error27 = () => {
  const Sizable = {
    string: { unit: "\uBB38\uC790", verb: "to have" },
    file: { unit: "\uBC14\uC774\uD2B8", verb: "to have" },
    array: { unit: "\uAC1C", verb: "to have" },
    set: { unit: "\uAC1C", verb: "to have" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\uC785\uB825",
    email: "\uC774\uBA54\uC77C \uC8FC\uC18C",
    url: "URL",
    emoji: "\uC774\uBAA8\uC9C0",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \uB0A0\uC9DC\uC2DC\uAC04",
    date: "ISO \uB0A0\uC9DC",
    time: "ISO \uC2DC\uAC04",
    duration: "ISO \uAE30\uAC04",
    ipv4: "IPv4 \uC8FC\uC18C",
    ipv6: "IPv6 \uC8FC\uC18C",
    cidrv4: "IPv4 \uBC94\uC704",
    cidrv6: "IPv6 \uBC94\uC704",
    base64: "base64 \uC778\uCF54\uB529 \uBB38\uC790\uC5F4",
    base64url: "base64url \uC778\uCF54\uB529 \uBB38\uC790\uC5F4",
    json_string: "JSON \uBB38\uC790\uC5F4",
    e164: "E.164 \uBC88\uD638",
    jwt: "JWT",
    template_literal: "\uC785\uB825"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\uC798\uBABB\uB41C \uC785\uB825: \uC608\uC0C1 \uD0C0\uC785\uC740 instanceof ${issue2.expected}, \uBC1B\uC740 \uD0C0\uC785\uC740 ${received}\uC785\uB2C8\uB2E4`;
        }
        return `\uC798\uBABB\uB41C \uC785\uB825: \uC608\uC0C1 \uD0C0\uC785\uC740 ${expected}, \uBC1B\uC740 \uD0C0\uC785\uC740 ${received}\uC785\uB2C8\uB2E4`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\uC798\uBABB\uB41C \uC785\uB825: \uAC12\uC740 ${stringifyPrimitive(issue2.values[0])} \uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4`;
        return `\uC798\uBABB\uB41C \uC635\uC158: ${joinValues(issue2.values, "\uB610\uB294 ")} \uC911 \uD558\uB098\uC5EC\uC57C \uD569\uB2C8\uB2E4`;
      case "too_big": {
        const adj = issue2.inclusive ? "\uC774\uD558" : "\uBBF8\uB9CC";
        const suffix = adj === "\uBBF8\uB9CC" ? "\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4" : "\uC5EC\uC57C \uD569\uB2C8\uB2E4";
        const sizing = getSizing(issue2.origin);
        const unit = sizing?.unit ?? "\uC694\uC18C";
        if (sizing)
          return `${issue2.origin ?? "\uAC12"}\uC774 \uB108\uBB34 \uD07D\uB2C8\uB2E4: ${issue2.maximum.toString()}${unit} ${adj}${suffix}`;
        return `${issue2.origin ?? "\uAC12"}\uC774 \uB108\uBB34 \uD07D\uB2C8\uB2E4: ${issue2.maximum.toString()} ${adj}${suffix}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? "\uC774\uC0C1" : "\uCD08\uACFC";
        const suffix = adj === "\uC774\uC0C1" ? "\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4" : "\uC5EC\uC57C \uD569\uB2C8\uB2E4";
        const sizing = getSizing(issue2.origin);
        const unit = sizing?.unit ?? "\uC694\uC18C";
        if (sizing) {
          return `${issue2.origin ?? "\uAC12"}\uC774 \uB108\uBB34 \uC791\uC2B5\uB2C8\uB2E4: ${issue2.minimum.toString()}${unit} ${adj}${suffix}`;
        }
        return `${issue2.origin ?? "\uAC12"}\uC774 \uB108\uBB34 \uC791\uC2B5\uB2C8\uB2E4: ${issue2.minimum.toString()} ${adj}${suffix}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\uC798\uBABB\uB41C \uBB38\uC790\uC5F4: "${_issue.prefix}"(\uC73C)\uB85C \uC2DC\uC791\uD574\uC57C \uD569\uB2C8\uB2E4`;
        }
        if (_issue.format === "ends_with")
          return `\uC798\uBABB\uB41C \uBB38\uC790\uC5F4: "${_issue.suffix}"(\uC73C)\uB85C \uB05D\uB098\uC57C \uD569\uB2C8\uB2E4`;
        if (_issue.format === "includes")
          return `\uC798\uBABB\uB41C \uBB38\uC790\uC5F4: "${_issue.includes}"\uC744(\uB97C) \uD3EC\uD568\uD574\uC57C \uD569\uB2C8\uB2E4`;
        if (_issue.format === "regex")
          return `\uC798\uBABB\uB41C \uBB38\uC790\uC5F4: \uC815\uADDC\uC2DD ${_issue.pattern} \uD328\uD134\uACFC \uC77C\uCE58\uD574\uC57C \uD569\uB2C8\uB2E4`;
        return `\uC798\uBABB\uB41C ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\uC798\uBABB\uB41C \uC22B\uC790: ${issue2.divisor}\uC758 \uBC30\uC218\uC5EC\uC57C \uD569\uB2C8\uB2E4`;
      case "unrecognized_keys":
        return `\uC778\uC2DD\uD560 \uC218 \uC5C6\uB294 \uD0A4: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\uC798\uBABB\uB41C \uD0A4: ${issue2.origin}`;
      case "invalid_union":
        return `\uC798\uBABB\uB41C \uC785\uB825`;
      case "invalid_element":
        return `\uC798\uBABB\uB41C \uAC12: ${issue2.origin}`;
      default:
        return `\uC798\uBABB\uB41C \uC785\uB825`;
    }
  };
};
function ko_default() {
  return {
    localeError: error27()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/lt.js
var capitalizeFirstCharacter = (text) => {
  return text.charAt(0).toUpperCase() + text.slice(1);
};
function getUnitTypeFromNumber(number4) {
  const abs = Math.abs(number4);
  const last = abs % 10;
  const last2 = abs % 100;
  if (last2 >= 11 && last2 <= 19 || last === 0)
    return "many";
  if (last === 1)
    return "one";
  return "few";
}
var error28 = () => {
  const Sizable = {
    string: {
      unit: {
        one: "simbolis",
        few: "simboliai",
        many: "simboli\u0173"
      },
      verb: {
        smaller: {
          inclusive: "turi b\u016Bti ne ilgesn\u0117 kaip",
          notInclusive: "turi b\u016Bti trumpesn\u0117 kaip"
        },
        bigger: {
          inclusive: "turi b\u016Bti ne trumpesn\u0117 kaip",
          notInclusive: "turi b\u016Bti ilgesn\u0117 kaip"
        }
      }
    },
    file: {
      unit: {
        one: "baitas",
        few: "baitai",
        many: "bait\u0173"
      },
      verb: {
        smaller: {
          inclusive: "turi b\u016Bti ne didesnis kaip",
          notInclusive: "turi b\u016Bti ma\u017Eesnis kaip"
        },
        bigger: {
          inclusive: "turi b\u016Bti ne ma\u017Eesnis kaip",
          notInclusive: "turi b\u016Bti didesnis kaip"
        }
      }
    },
    array: {
      unit: {
        one: "element\u0105",
        few: "elementus",
        many: "element\u0173"
      },
      verb: {
        smaller: {
          inclusive: "turi tur\u0117ti ne daugiau kaip",
          notInclusive: "turi tur\u0117ti ma\u017Eiau kaip"
        },
        bigger: {
          inclusive: "turi tur\u0117ti ne ma\u017Eiau kaip",
          notInclusive: "turi tur\u0117ti daugiau kaip"
        }
      }
    },
    set: {
      unit: {
        one: "element\u0105",
        few: "elementus",
        many: "element\u0173"
      },
      verb: {
        smaller: {
          inclusive: "turi tur\u0117ti ne daugiau kaip",
          notInclusive: "turi tur\u0117ti ma\u017Eiau kaip"
        },
        bigger: {
          inclusive: "turi tur\u0117ti ne ma\u017Eiau kaip",
          notInclusive: "turi tur\u0117ti daugiau kaip"
        }
      }
    }
  };
  function getSizing(origin, unitType, inclusive, targetShouldBe) {
    const result = Sizable[origin] ?? null;
    if (result === null)
      return result;
    return {
      unit: result.unit[unitType],
      verb: result.verb[targetShouldBe][inclusive ? "inclusive" : "notInclusive"]
    };
  }
  const FormatDictionary = {
    regex: "\u012Fvestis",
    email: "el. pa\u0161to adresas",
    url: "URL",
    emoji: "jaustukas",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO data ir laikas",
    date: "ISO data",
    time: "ISO laikas",
    duration: "ISO trukm\u0117",
    ipv4: "IPv4 adresas",
    ipv6: "IPv6 adresas",
    cidrv4: "IPv4 tinklo prefiksas (CIDR)",
    cidrv6: "IPv6 tinklo prefiksas (CIDR)",
    base64: "base64 u\u017Ekoduota eilut\u0117",
    base64url: "base64url u\u017Ekoduota eilut\u0117",
    json_string: "JSON eilut\u0117",
    e164: "E.164 numeris",
    jwt: "JWT",
    template_literal: "\u012Fvestis"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "skai\u010Dius",
    bigint: "sveikasis skai\u010Dius",
    string: "eilut\u0117",
    boolean: "login\u0117 reik\u0161m\u0117",
    undefined: "neapibr\u0117\u017Eta reik\u0161m\u0117",
    function: "funkcija",
    symbol: "simbolis",
    array: "masyvas",
    object: "objektas",
    null: "nulin\u0117 reik\u0161m\u0117"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Gautas tipas ${received}, o tik\u0117tasi - instanceof ${issue2.expected}`;
        }
        return `Gautas tipas ${received}, o tik\u0117tasi - ${expected}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Privalo b\u016Bti ${stringifyPrimitive(issue2.values[0])}`;
        return `Privalo b\u016Bti vienas i\u0161 ${joinValues(issue2.values, "|")} pasirinkim\u0173`;
      case "too_big": {
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        const sizing = getSizing(issue2.origin, getUnitTypeFromNumber(Number(issue2.maximum)), issue2.inclusive ?? false, "smaller");
        if (sizing?.verb)
          return `${capitalizeFirstCharacter(origin ?? issue2.origin ?? "reik\u0161m\u0117")} ${sizing.verb} ${issue2.maximum.toString()} ${sizing.unit ?? "element\u0173"}`;
        const adj = issue2.inclusive ? "ne didesnis kaip" : "ma\u017Eesnis kaip";
        return `${capitalizeFirstCharacter(origin ?? issue2.origin ?? "reik\u0161m\u0117")} turi b\u016Bti ${adj} ${issue2.maximum.toString()} ${sizing?.unit}`;
      }
      case "too_small": {
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        const sizing = getSizing(issue2.origin, getUnitTypeFromNumber(Number(issue2.minimum)), issue2.inclusive ?? false, "bigger");
        if (sizing?.verb)
          return `${capitalizeFirstCharacter(origin ?? issue2.origin ?? "reik\u0161m\u0117")} ${sizing.verb} ${issue2.minimum.toString()} ${sizing.unit ?? "element\u0173"}`;
        const adj = issue2.inclusive ? "ne ma\u017Eesnis kaip" : "didesnis kaip";
        return `${capitalizeFirstCharacter(origin ?? issue2.origin ?? "reik\u0161m\u0117")} turi b\u016Bti ${adj} ${issue2.minimum.toString()} ${sizing?.unit}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `Eilut\u0117 privalo prasid\u0117ti "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Eilut\u0117 privalo pasibaigti "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Eilut\u0117 privalo \u012Ftraukti "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Eilut\u0117 privalo atitikti ${_issue.pattern}`;
        return `Neteisingas ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Skai\u010Dius privalo b\u016Bti ${issue2.divisor} kartotinis.`;
      case "unrecognized_keys":
        return `Neatpa\u017Eint${issue2.keys.length > 1 ? "i" : "as"} rakt${issue2.keys.length > 1 ? "ai" : "as"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return "Rastas klaidingas raktas";
      case "invalid_union":
        return "Klaidinga \u012Fvestis";
      case "invalid_element": {
        const origin = TypeDictionary[issue2.origin] ?? issue2.origin;
        return `${capitalizeFirstCharacter(origin ?? issue2.origin ?? "reik\u0161m\u0117")} turi klaiding\u0105 \u012Fvest\u012F`;
      }
      default:
        return "Klaidinga \u012Fvestis";
    }
  };
};
function lt_default() {
  return {
    localeError: error28()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/mk.js
var error29 = () => {
  const Sizable = {
    string: { unit: "\u0437\u043D\u0430\u0446\u0438", verb: "\u0434\u0430 \u0438\u043C\u0430\u0430\u0442" },
    file: { unit: "\u0431\u0430\u0458\u0442\u0438", verb: "\u0434\u0430 \u0438\u043C\u0430\u0430\u0442" },
    array: { unit: "\u0441\u0442\u0430\u0432\u043A\u0438", verb: "\u0434\u0430 \u0438\u043C\u0430\u0430\u0442" },
    set: { unit: "\u0441\u0442\u0430\u0432\u043A\u0438", verb: "\u0434\u0430 \u0438\u043C\u0430\u0430\u0442" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0432\u043D\u0435\u0441",
    email: "\u0430\u0434\u0440\u0435\u0441\u0430 \u043D\u0430 \u0435-\u043F\u043E\u0448\u0442\u0430",
    url: "URL",
    emoji: "\u0435\u043C\u043E\u045F\u0438",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \u0434\u0430\u0442\u0443\u043C \u0438 \u0432\u0440\u0435\u043C\u0435",
    date: "ISO \u0434\u0430\u0442\u0443\u043C",
    time: "ISO \u0432\u0440\u0435\u043C\u0435",
    duration: "ISO \u0432\u0440\u0435\u043C\u0435\u0442\u0440\u0430\u0435\u045A\u0435",
    ipv4: "IPv4 \u0430\u0434\u0440\u0435\u0441\u0430",
    ipv6: "IPv6 \u0430\u0434\u0440\u0435\u0441\u0430",
    cidrv4: "IPv4 \u043E\u043F\u0441\u0435\u0433",
    cidrv6: "IPv6 \u043E\u043F\u0441\u0435\u0433",
    base64: "base64-\u0435\u043D\u043A\u043E\u0434\u0438\u0440\u0430\u043D\u0430 \u043D\u0438\u0437\u0430",
    base64url: "base64url-\u0435\u043D\u043A\u043E\u0434\u0438\u0440\u0430\u043D\u0430 \u043D\u0438\u0437\u0430",
    json_string: "JSON \u043D\u0438\u0437\u0430",
    e164: "E.164 \u0431\u0440\u043E\u0458",
    jwt: "JWT",
    template_literal: "\u0432\u043D\u0435\u0441"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0431\u0440\u043E\u0458",
    array: "\u043D\u0438\u0437\u0430"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u0413\u0440\u0435\u0448\u0435\u043D \u0432\u043D\u0435\u0441: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 instanceof ${issue2.expected}, \u043F\u0440\u0438\u043C\u0435\u043D\u043E ${received}`;
        }
        return `\u0413\u0440\u0435\u0448\u0435\u043D \u0432\u043D\u0435\u0441: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${expected}, \u043F\u0440\u0438\u043C\u0435\u043D\u043E ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Invalid input: expected ${stringifyPrimitive(issue2.values[0])}`;
        return `\u0413\u0440\u0435\u0448\u0430\u043D\u0430 \u043E\u043F\u0446\u0438\u0458\u0430: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 \u0435\u0434\u043D\u0430 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u041F\u0440\u0435\u043C\u043D\u043E\u0433\u0443 \u0433\u043E\u043B\u0435\u043C: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.origin ?? "\u0432\u0440\u0435\u0434\u043D\u043E\u0441\u0442\u0430"} \u0434\u0430 \u0438\u043C\u0430 ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0438"}`;
        return `\u041F\u0440\u0435\u043C\u043D\u043E\u0433\u0443 \u0433\u043E\u043B\u0435\u043C: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.origin ?? "\u0432\u0440\u0435\u0434\u043D\u043E\u0441\u0442\u0430"} \u0434\u0430 \u0431\u0438\u0434\u0435 ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u041F\u0440\u0435\u043C\u043D\u043E\u0433\u0443 \u043C\u0430\u043B: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.origin} \u0434\u0430 \u0438\u043C\u0430 ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u041F\u0440\u0435\u043C\u043D\u043E\u0433\u0443 \u043C\u0430\u043B: \u0441\u0435 \u043E\u0447\u0435\u043A\u0443\u0432\u0430 ${issue2.origin} \u0434\u0430 \u0431\u0438\u0434\u0435 ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u041D\u0435\u0432\u0430\u0436\u0435\u0447\u043A\u0430 \u043D\u0438\u0437\u0430: \u043C\u043E\u0440\u0430 \u0434\u0430 \u0437\u0430\u043F\u043E\u0447\u043D\u0443\u0432\u0430 \u0441\u043E "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `\u041D\u0435\u0432\u0430\u0436\u0435\u0447\u043A\u0430 \u043D\u0438\u0437\u0430: \u043C\u043E\u0440\u0430 \u0434\u0430 \u0437\u0430\u0432\u0440\u0448\u0443\u0432\u0430 \u0441\u043E "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u041D\u0435\u0432\u0430\u0436\u0435\u0447\u043A\u0430 \u043D\u0438\u0437\u0430: \u043C\u043E\u0440\u0430 \u0434\u0430 \u0432\u043A\u043B\u0443\u0447\u0443\u0432\u0430 "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u041D\u0435\u0432\u0430\u0436\u0435\u0447\u043A\u0430 \u043D\u0438\u0437\u0430: \u043C\u043E\u0440\u0430 \u0434\u0430 \u043E\u0434\u0433\u043E\u0430\u0440\u0430 \u043D\u0430 \u043F\u0430\u0442\u0435\u0440\u043D\u043E\u0442 ${_issue.pattern}`;
        return `Invalid ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u0413\u0440\u0435\u0448\u0435\u043D \u0431\u0440\u043E\u0458: \u043C\u043E\u0440\u0430 \u0434\u0430 \u0431\u0438\u0434\u0435 \u0434\u0435\u043B\u0438\u0432 \u0441\u043E ${issue2.divisor}`;
      case "unrecognized_keys":
        return `${issue2.keys.length > 1 ? "\u041D\u0435\u043F\u0440\u0435\u043F\u043E\u0437\u043D\u0430\u0435\u043D\u0438 \u043A\u043B\u0443\u0447\u0435\u0432\u0438" : "\u041D\u0435\u043F\u0440\u0435\u043F\u043E\u0437\u043D\u0430\u0435\u043D \u043A\u043B\u0443\u0447"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u0413\u0440\u0435\u0448\u0435\u043D \u043A\u043B\u0443\u0447 \u0432\u043E ${issue2.origin}`;
      case "invalid_union":
        return "\u0413\u0440\u0435\u0448\u0435\u043D \u0432\u043D\u0435\u0441";
      case "invalid_element":
        return `\u0413\u0440\u0435\u0448\u043D\u0430 \u0432\u0440\u0435\u0434\u043D\u043E\u0441\u0442 \u0432\u043E ${issue2.origin}`;
      default:
        return `\u0413\u0440\u0435\u0448\u0435\u043D \u0432\u043D\u0435\u0441`;
    }
  };
};
function mk_default() {
  return {
    localeError: error29()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ms.js
var error30 = () => {
  const Sizable = {
    string: { unit: "aksara", verb: "mempunyai" },
    file: { unit: "bait", verb: "mempunyai" },
    array: { unit: "elemen", verb: "mempunyai" },
    set: { unit: "elemen", verb: "mempunyai" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "alamat e-mel",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "tarikh masa ISO",
    date: "tarikh ISO",
    time: "masa ISO",
    duration: "tempoh ISO",
    ipv4: "alamat IPv4",
    ipv6: "alamat IPv6",
    cidrv4: "julat IPv4",
    cidrv6: "julat IPv6",
    base64: "string dikodkan base64",
    base64url: "string dikodkan base64url",
    json_string: "string JSON",
    e164: "nombor E.164",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "nombor"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Input tidak sah: dijangka instanceof ${issue2.expected}, diterima ${received}`;
        }
        return `Input tidak sah: dijangka ${expected}, diterima ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Input tidak sah: dijangka ${stringifyPrimitive(issue2.values[0])}`;
        return `Pilihan tidak sah: dijangka salah satu daripada ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Terlalu besar: dijangka ${issue2.origin ?? "nilai"} ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elemen"}`;
        return `Terlalu besar: dijangka ${issue2.origin ?? "nilai"} adalah ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Terlalu kecil: dijangka ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Terlalu kecil: dijangka ${issue2.origin} adalah ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `String tidak sah: mesti bermula dengan "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `String tidak sah: mesti berakhir dengan "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `String tidak sah: mesti mengandungi "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `String tidak sah: mesti sepadan dengan corak ${_issue.pattern}`;
        return `${FormatDictionary[_issue.format] ?? issue2.format} tidak sah`;
      }
      case "not_multiple_of":
        return `Nombor tidak sah: perlu gandaan ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Kunci tidak dikenali: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Kunci tidak sah dalam ${issue2.origin}`;
      case "invalid_union":
        return "Input tidak sah";
      case "invalid_element":
        return `Nilai tidak sah dalam ${issue2.origin}`;
      default:
        return `Input tidak sah`;
    }
  };
};
function ms_default() {
  return {
    localeError: error30()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/nl.js
var error31 = () => {
  const Sizable = {
    string: { unit: "tekens", verb: "heeft" },
    file: { unit: "bytes", verb: "heeft" },
    array: { unit: "elementen", verb: "heeft" },
    set: { unit: "elementen", verb: "heeft" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "invoer",
    email: "emailadres",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datum en tijd",
    date: "ISO datum",
    time: "ISO tijd",
    duration: "ISO duur",
    ipv4: "IPv4-adres",
    ipv6: "IPv6-adres",
    cidrv4: "IPv4-bereik",
    cidrv6: "IPv6-bereik",
    base64: "base64-gecodeerde tekst",
    base64url: "base64 URL-gecodeerde tekst",
    json_string: "JSON string",
    e164: "E.164-nummer",
    jwt: "JWT",
    template_literal: "invoer"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "getal"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Ongeldige invoer: verwacht instanceof ${issue2.expected}, ontving ${received}`;
        }
        return `Ongeldige invoer: verwacht ${expected}, ontving ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Ongeldige invoer: verwacht ${stringifyPrimitive(issue2.values[0])}`;
        return `Ongeldige optie: verwacht \xE9\xE9n van ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        const longName = issue2.origin === "date" ? "laat" : issue2.origin === "string" ? "lang" : "groot";
        if (sizing)
          return `Te ${longName}: verwacht dat ${issue2.origin ?? "waarde"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementen"} ${sizing.verb}`;
        return `Te ${longName}: verwacht dat ${issue2.origin ?? "waarde"} ${adj}${issue2.maximum.toString()} is`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        const shortName = issue2.origin === "date" ? "vroeg" : issue2.origin === "string" ? "kort" : "klein";
        if (sizing) {
          return `Te ${shortName}: verwacht dat ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit} ${sizing.verb}`;
        }
        return `Te ${shortName}: verwacht dat ${issue2.origin} ${adj}${issue2.minimum.toString()} is`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `Ongeldige tekst: moet met "${_issue.prefix}" beginnen`;
        }
        if (_issue.format === "ends_with")
          return `Ongeldige tekst: moet op "${_issue.suffix}" eindigen`;
        if (_issue.format === "includes")
          return `Ongeldige tekst: moet "${_issue.includes}" bevatten`;
        if (_issue.format === "regex")
          return `Ongeldige tekst: moet overeenkomen met patroon ${_issue.pattern}`;
        return `Ongeldig: ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Ongeldig getal: moet een veelvoud van ${issue2.divisor} zijn`;
      case "unrecognized_keys":
        return `Onbekende key${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Ongeldige key in ${issue2.origin}`;
      case "invalid_union":
        return "Ongeldige invoer";
      case "invalid_element":
        return `Ongeldige waarde in ${issue2.origin}`;
      default:
        return `Ongeldige invoer`;
    }
  };
};
function nl_default() {
  return {
    localeError: error31()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/no.js
var error32 = () => {
  const Sizable = {
    string: { unit: "tegn", verb: "\xE5 ha" },
    file: { unit: "bytes", verb: "\xE5 ha" },
    array: { unit: "elementer", verb: "\xE5 inneholde" },
    set: { unit: "elementer", verb: "\xE5 inneholde" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "e-postadresse",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO dato- og klokkeslett",
    date: "ISO-dato",
    time: "ISO-klokkeslett",
    duration: "ISO-varighet",
    ipv4: "IPv4-omr\xE5de",
    ipv6: "IPv6-omr\xE5de",
    cidrv4: "IPv4-spekter",
    cidrv6: "IPv6-spekter",
    base64: "base64-enkodet streng",
    base64url: "base64url-enkodet streng",
    json_string: "JSON-streng",
    e164: "E.164-nummer",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "tall",
    array: "liste"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Ugyldig input: forventet instanceof ${issue2.expected}, fikk ${received}`;
        }
        return `Ugyldig input: forventet ${expected}, fikk ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Ugyldig verdi: forventet ${stringifyPrimitive(issue2.values[0])}`;
        return `Ugyldig valg: forventet en av ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `For stor(t): forventet ${issue2.origin ?? "value"} til \xE5 ha ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementer"}`;
        return `For stor(t): forventet ${issue2.origin ?? "value"} til \xE5 ha ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `For lite(n): forventet ${issue2.origin} til \xE5 ha ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `For lite(n): forventet ${issue2.origin} til \xE5 ha ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Ugyldig streng: m\xE5 starte med "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Ugyldig streng: m\xE5 ende med "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Ugyldig streng: m\xE5 inneholde "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Ugyldig streng: m\xE5 matche m\xF8nsteret ${_issue.pattern}`;
        return `Ugyldig ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Ugyldig tall: m\xE5 v\xE6re et multiplum av ${issue2.divisor}`;
      case "unrecognized_keys":
        return `${issue2.keys.length > 1 ? "Ukjente n\xF8kler" : "Ukjent n\xF8kkel"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Ugyldig n\xF8kkel i ${issue2.origin}`;
      case "invalid_union":
        return "Ugyldig input";
      case "invalid_element":
        return `Ugyldig verdi i ${issue2.origin}`;
      default:
        return `Ugyldig input`;
    }
  };
};
function no_default() {
  return {
    localeError: error32()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ota.js
var error33 = () => {
  const Sizable = {
    string: { unit: "harf", verb: "olmal\u0131d\u0131r" },
    file: { unit: "bayt", verb: "olmal\u0131d\u0131r" },
    array: { unit: "unsur", verb: "olmal\u0131d\u0131r" },
    set: { unit: "unsur", verb: "olmal\u0131d\u0131r" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "giren",
    email: "epostag\xE2h",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO heng\xE2m\u0131",
    date: "ISO tarihi",
    time: "ISO zaman\u0131",
    duration: "ISO m\xFCddeti",
    ipv4: "IPv4 ni\u015F\xE2n\u0131",
    ipv6: "IPv6 ni\u015F\xE2n\u0131",
    cidrv4: "IPv4 menzili",
    cidrv6: "IPv6 menzili",
    base64: "base64-\u015Fifreli metin",
    base64url: "base64url-\u015Fifreli metin",
    json_string: "JSON metin",
    e164: "E.164 say\u0131s\u0131",
    jwt: "JWT",
    template_literal: "giren"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "numara",
    array: "saf",
    null: "gayb"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `F\xE2sit giren: umulan instanceof ${issue2.expected}, al\u0131nan ${received}`;
        }
        return `F\xE2sit giren: umulan ${expected}, al\u0131nan ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `F\xE2sit giren: umulan ${stringifyPrimitive(issue2.values[0])}`;
        return `F\xE2sit tercih: m\xFBteberler ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Fazla b\xFCy\xFCk: ${issue2.origin ?? "value"}, ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"} sahip olmal\u0131yd\u0131.`;
        return `Fazla b\xFCy\xFCk: ${issue2.origin ?? "value"}, ${adj}${issue2.maximum.toString()} olmal\u0131yd\u0131.`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Fazla k\xFC\xE7\xFCk: ${issue2.origin}, ${adj}${issue2.minimum.toString()} ${sizing.unit} sahip olmal\u0131yd\u0131.`;
        }
        return `Fazla k\xFC\xE7\xFCk: ${issue2.origin}, ${adj}${issue2.minimum.toString()} olmal\u0131yd\u0131.`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `F\xE2sit metin: "${_issue.prefix}" ile ba\u015Flamal\u0131.`;
        if (_issue.format === "ends_with")
          return `F\xE2sit metin: "${_issue.suffix}" ile bitmeli.`;
        if (_issue.format === "includes")
          return `F\xE2sit metin: "${_issue.includes}" ihtiv\xE2 etmeli.`;
        if (_issue.format === "regex")
          return `F\xE2sit metin: ${_issue.pattern} nak\u015F\u0131na uymal\u0131.`;
        return `F\xE2sit ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `F\xE2sit say\u0131: ${issue2.divisor} kat\u0131 olmal\u0131yd\u0131.`;
      case "unrecognized_keys":
        return `Tan\u0131nmayan anahtar ${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `${issue2.origin} i\xE7in tan\u0131nmayan anahtar var.`;
      case "invalid_union":
        return "Giren tan\u0131namad\u0131.";
      case "invalid_element":
        return `${issue2.origin} i\xE7in tan\u0131nmayan k\u0131ymet var.`;
      default:
        return `K\u0131ymet tan\u0131namad\u0131.`;
    }
  };
};
function ota_default() {
  return {
    localeError: error33()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ps.js
var error34 = () => {
  const Sizable = {
    string: { unit: "\u062A\u0648\u06A9\u064A", verb: "\u0648\u0644\u0631\u064A" },
    file: { unit: "\u0628\u0627\u06CC\u067C\u0633", verb: "\u0648\u0644\u0631\u064A" },
    array: { unit: "\u062A\u0648\u06A9\u064A", verb: "\u0648\u0644\u0631\u064A" },
    set: { unit: "\u062A\u0648\u06A9\u064A", verb: "\u0648\u0644\u0631\u064A" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0648\u0631\u0648\u062F\u064A",
    email: "\u0628\u0631\u06CC\u069A\u0646\u0627\u0644\u06CC\u06A9",
    url: "\u06CC\u0648 \u0622\u0631 \u0627\u0644",
    emoji: "\u0627\u06CC\u0645\u0648\u062C\u064A",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "\u0646\u06CC\u067C\u0647 \u0627\u0648 \u0648\u062E\u062A",
    date: "\u0646\u06D0\u067C\u0647",
    time: "\u0648\u062E\u062A",
    duration: "\u0645\u0648\u062F\u0647",
    ipv4: "\u062F IPv4 \u067E\u062A\u0647",
    ipv6: "\u062F IPv6 \u067E\u062A\u0647",
    cidrv4: "\u062F IPv4 \u0633\u0627\u062D\u0647",
    cidrv6: "\u062F IPv6 \u0633\u0627\u062D\u0647",
    base64: "base64-encoded \u0645\u062A\u0646",
    base64url: "base64url-encoded \u0645\u062A\u0646",
    json_string: "JSON \u0645\u062A\u0646",
    e164: "\u062F E.164 \u0634\u0645\u06D0\u0631\u0647",
    jwt: "JWT",
    template_literal: "\u0648\u0631\u0648\u062F\u064A"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0639\u062F\u062F",
    array: "\u0627\u0631\u06D0"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u0646\u0627\u0633\u0645 \u0648\u0631\u0648\u062F\u064A: \u0628\u0627\u06CC\u062F instanceof ${issue2.expected} \u0648\u0627\u06CC, \u0645\u06AB\u0631 ${received} \u062A\u0631\u0644\u0627\u0633\u0647 \u0634\u0648`;
        }
        return `\u0646\u0627\u0633\u0645 \u0648\u0631\u0648\u062F\u064A: \u0628\u0627\u06CC\u062F ${expected} \u0648\u0627\u06CC, \u0645\u06AB\u0631 ${received} \u062A\u0631\u0644\u0627\u0633\u0647 \u0634\u0648`;
      }
      case "invalid_value":
        if (issue2.values.length === 1) {
          return `\u0646\u0627\u0633\u0645 \u0648\u0631\u0648\u062F\u064A: \u0628\u0627\u06CC\u062F ${stringifyPrimitive(issue2.values[0])} \u0648\u0627\u06CC`;
        }
        return `\u0646\u0627\u0633\u0645 \u0627\u0646\u062A\u062E\u0627\u0628: \u0628\u0627\u06CC\u062F \u06CC\u0648 \u0644\u0647 ${joinValues(issue2.values, "|")} \u0685\u062E\u0647 \u0648\u0627\u06CC`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0689\u06CC\u0631 \u0644\u0648\u06CC: ${issue2.origin ?? "\u0627\u0631\u0632\u069A\u062A"} \u0628\u0627\u06CC\u062F ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0639\u0646\u0635\u0631\u0648\u0646\u0647"} \u0648\u0644\u0631\u064A`;
        }
        return `\u0689\u06CC\u0631 \u0644\u0648\u06CC: ${issue2.origin ?? "\u0627\u0631\u0632\u069A\u062A"} \u0628\u0627\u06CC\u062F ${adj}${issue2.maximum.toString()} \u0648\u064A`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0689\u06CC\u0631 \u06A9\u0648\u0686\u0646\u06CC: ${issue2.origin} \u0628\u0627\u06CC\u062F ${adj}${issue2.minimum.toString()} ${sizing.unit} \u0648\u0644\u0631\u064A`;
        }
        return `\u0689\u06CC\u0631 \u06A9\u0648\u0686\u0646\u06CC: ${issue2.origin} \u0628\u0627\u06CC\u062F ${adj}${issue2.minimum.toString()} \u0648\u064A`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u0646\u0627\u0633\u0645 \u0645\u062A\u0646: \u0628\u0627\u06CC\u062F \u062F "${_issue.prefix}" \u0633\u0631\u0647 \u067E\u06CC\u0644 \u0634\u064A`;
        }
        if (_issue.format === "ends_with") {
          return `\u0646\u0627\u0633\u0645 \u0645\u062A\u0646: \u0628\u0627\u06CC\u062F \u062F "${_issue.suffix}" \u0633\u0631\u0647 \u067E\u0627\u06CC \u062A\u0647 \u0648\u0631\u0633\u064A\u0696\u064A`;
        }
        if (_issue.format === "includes") {
          return `\u0646\u0627\u0633\u0645 \u0645\u062A\u0646: \u0628\u0627\u06CC\u062F "${_issue.includes}" \u0648\u0644\u0631\u064A`;
        }
        if (_issue.format === "regex") {
          return `\u0646\u0627\u0633\u0645 \u0645\u062A\u0646: \u0628\u0627\u06CC\u062F \u062F ${_issue.pattern} \u0633\u0631\u0647 \u0645\u0637\u0627\u0628\u0642\u062A \u0648\u0644\u0631\u064A`;
        }
        return `${FormatDictionary[_issue.format] ?? issue2.format} \u0646\u0627\u0633\u0645 \u062F\u06CC`;
      }
      case "not_multiple_of":
        return `\u0646\u0627\u0633\u0645 \u0639\u062F\u062F: \u0628\u0627\u06CC\u062F \u062F ${issue2.divisor} \u0645\u0636\u0631\u0628 \u0648\u064A`;
      case "unrecognized_keys":
        return `\u0646\u0627\u0633\u0645 ${issue2.keys.length > 1 ? "\u06A9\u0644\u06CC\u0689\u0648\u0646\u0647" : "\u06A9\u0644\u06CC\u0689"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u0646\u0627\u0633\u0645 \u06A9\u0644\u06CC\u0689 \u067E\u0647 ${issue2.origin} \u06A9\u06D0`;
      case "invalid_union":
        return `\u0646\u0627\u0633\u0645\u0647 \u0648\u0631\u0648\u062F\u064A`;
      case "invalid_element":
        return `\u0646\u0627\u0633\u0645 \u0639\u0646\u0635\u0631 \u067E\u0647 ${issue2.origin} \u06A9\u06D0`;
      default:
        return `\u0646\u0627\u0633\u0645\u0647 \u0648\u0631\u0648\u062F\u064A`;
    }
  };
};
function ps_default() {
  return {
    localeError: error34()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/pl.js
var error35 = () => {
  const Sizable = {
    string: { unit: "znak\xF3w", verb: "mie\u0107" },
    file: { unit: "bajt\xF3w", verb: "mie\u0107" },
    array: { unit: "element\xF3w", verb: "mie\u0107" },
    set: { unit: "element\xF3w", verb: "mie\u0107" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "wyra\u017Cenie",
    email: "adres email",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "data i godzina w formacie ISO",
    date: "data w formacie ISO",
    time: "godzina w formacie ISO",
    duration: "czas trwania ISO",
    ipv4: "adres IPv4",
    ipv6: "adres IPv6",
    cidrv4: "zakres IPv4",
    cidrv6: "zakres IPv6",
    base64: "ci\u0105g znak\xF3w zakodowany w formacie base64",
    base64url: "ci\u0105g znak\xF3w zakodowany w formacie base64url",
    json_string: "ci\u0105g znak\xF3w w formacie JSON",
    e164: "liczba E.164",
    jwt: "JWT",
    template_literal: "wej\u015Bcie"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "liczba",
    array: "tablica"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Nieprawid\u0142owe dane wej\u015Bciowe: oczekiwano instanceof ${issue2.expected}, otrzymano ${received}`;
        }
        return `Nieprawid\u0142owe dane wej\u015Bciowe: oczekiwano ${expected}, otrzymano ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Nieprawid\u0142owe dane wej\u015Bciowe: oczekiwano ${stringifyPrimitive(issue2.values[0])}`;
        return `Nieprawid\u0142owa opcja: oczekiwano jednej z warto\u015Bci ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Za du\u017Ca warto\u015B\u0107: oczekiwano, \u017Ce ${issue2.origin ?? "warto\u015B\u0107"} b\u0119dzie mie\u0107 ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "element\xF3w"}`;
        }
        return `Zbyt du\u017C(y/a/e): oczekiwano, \u017Ce ${issue2.origin ?? "warto\u015B\u0107"} b\u0119dzie wynosi\u0107 ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Za ma\u0142a warto\u015B\u0107: oczekiwano, \u017Ce ${issue2.origin ?? "warto\u015B\u0107"} b\u0119dzie mie\u0107 ${adj}${issue2.minimum.toString()} ${sizing.unit ?? "element\xF3w"}`;
        }
        return `Zbyt ma\u0142(y/a/e): oczekiwano, \u017Ce ${issue2.origin ?? "warto\u015B\u0107"} b\u0119dzie wynosi\u0107 ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Nieprawid\u0142owy ci\u0105g znak\xF3w: musi zaczyna\u0107 si\u0119 od "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Nieprawid\u0142owy ci\u0105g znak\xF3w: musi ko\u0144czy\u0107 si\u0119 na "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Nieprawid\u0142owy ci\u0105g znak\xF3w: musi zawiera\u0107 "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Nieprawid\u0142owy ci\u0105g znak\xF3w: musi odpowiada\u0107 wzorcowi ${_issue.pattern}`;
        return `Nieprawid\u0142ow(y/a/e) ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Nieprawid\u0142owa liczba: musi by\u0107 wielokrotno\u015Bci\u0105 ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Nierozpoznane klucze${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Nieprawid\u0142owy klucz w ${issue2.origin}`;
      case "invalid_union":
        return "Nieprawid\u0142owe dane wej\u015Bciowe";
      case "invalid_element":
        return `Nieprawid\u0142owa warto\u015B\u0107 w ${issue2.origin}`;
      default:
        return `Nieprawid\u0142owe dane wej\u015Bciowe`;
    }
  };
};
function pl_default() {
  return {
    localeError: error35()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/pt.js
var error36 = () => {
  const Sizable = {
    string: { unit: "caracteres", verb: "ter" },
    file: { unit: "bytes", verb: "ter" },
    array: { unit: "itens", verb: "ter" },
    set: { unit: "itens", verb: "ter" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "padr\xE3o",
    email: "endere\xE7o de e-mail",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "data e hora ISO",
    date: "data ISO",
    time: "hora ISO",
    duration: "dura\xE7\xE3o ISO",
    ipv4: "endere\xE7o IPv4",
    ipv6: "endere\xE7o IPv6",
    cidrv4: "faixa de IPv4",
    cidrv6: "faixa de IPv6",
    base64: "texto codificado em base64",
    base64url: "URL codificada em base64",
    json_string: "texto JSON",
    e164: "n\xFAmero E.164",
    jwt: "JWT",
    template_literal: "entrada"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "n\xFAmero",
    null: "nulo"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Tipo inv\xE1lido: esperado instanceof ${issue2.expected}, recebido ${received}`;
        }
        return `Tipo inv\xE1lido: esperado ${expected}, recebido ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Entrada inv\xE1lida: esperado ${stringifyPrimitive(issue2.values[0])}`;
        return `Op\xE7\xE3o inv\xE1lida: esperada uma das ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Muito grande: esperado que ${issue2.origin ?? "valor"} tivesse ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementos"}`;
        return `Muito grande: esperado que ${issue2.origin ?? "valor"} fosse ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Muito pequeno: esperado que ${issue2.origin} tivesse ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Muito pequeno: esperado que ${issue2.origin} fosse ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Texto inv\xE1lido: deve come\xE7ar com "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Texto inv\xE1lido: deve terminar com "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Texto inv\xE1lido: deve incluir "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Texto inv\xE1lido: deve corresponder ao padr\xE3o ${_issue.pattern}`;
        return `${FormatDictionary[_issue.format] ?? issue2.format} inv\xE1lido`;
      }
      case "not_multiple_of":
        return `N\xFAmero inv\xE1lido: deve ser m\xFAltiplo de ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Chave${issue2.keys.length > 1 ? "s" : ""} desconhecida${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Chave inv\xE1lida em ${issue2.origin}`;
      case "invalid_union":
        return "Entrada inv\xE1lida";
      case "invalid_element":
        return `Valor inv\xE1lido em ${issue2.origin}`;
      default:
        return `Campo inv\xE1lido`;
    }
  };
};
function pt_default() {
  return {
    localeError: error36()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ro.js
var error37 = () => {
  const Sizable = {
    string: { unit: "caractere", verb: "s\u0103 aib\u0103" },
    file: { unit: "octe\u021Bi", verb: "s\u0103 aib\u0103" },
    array: { unit: "elemente", verb: "s\u0103 aib\u0103" },
    set: { unit: "elemente", verb: "s\u0103 aib\u0103" },
    map: { unit: "intr\u0103ri", verb: "s\u0103 aib\u0103" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "intrare",
    email: "adres\u0103 de email",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "dat\u0103 \u0219i or\u0103 ISO",
    date: "dat\u0103 ISO",
    time: "or\u0103 ISO",
    duration: "durat\u0103 ISO",
    ipv4: "adres\u0103 IPv4",
    ipv6: "adres\u0103 IPv6",
    mac: "adres\u0103 MAC",
    cidrv4: "interval IPv4",
    cidrv6: "interval IPv6",
    base64: "\u0219ir codat base64",
    base64url: "\u0219ir codat base64url",
    json_string: "\u0219ir JSON",
    e164: "num\u0103r E.164",
    jwt: "JWT",
    template_literal: "intrare"
  };
  const TypeDictionary = {
    nan: "NaN",
    string: "\u0219ir",
    number: "num\u0103r",
    boolean: "boolean",
    function: "func\u021Bie",
    array: "matrice",
    object: "obiect",
    undefined: "nedefinit",
    symbol: "simbol",
    bigint: "num\u0103r mare",
    void: "void",
    never: "never",
    map: "hart\u0103",
    set: "set"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        return `Intrare invalid\u0103: a\u0219teptat ${expected}, primit ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Intrare invalid\u0103: a\u0219teptat ${stringifyPrimitive(issue2.values[0])}`;
        return `Op\u021Biune invalid\u0103: a\u0219teptat una dintre ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Prea mare: a\u0219teptat ca ${issue2.origin ?? "valoarea"} ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elemente"}`;
        return `Prea mare: a\u0219teptat ca ${issue2.origin ?? "valoarea"} s\u0103 fie ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Prea mic: a\u0219teptat ca ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Prea mic: a\u0219teptat ca ${issue2.origin} s\u0103 fie ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u0218ir invalid: trebuie s\u0103 \xEEnceap\u0103 cu "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `\u0218ir invalid: trebuie s\u0103 se termine cu "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u0218ir invalid: trebuie s\u0103 includ\u0103 "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u0218ir invalid: trebuie s\u0103 se potriveasc\u0103 cu modelul ${_issue.pattern}`;
        return `Format invalid: ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Num\u0103r invalid: trebuie s\u0103 fie multiplu de ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Chei nerecunoscute: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Cheie invalid\u0103 \xEEn ${issue2.origin}`;
      case "invalid_union":
        return "Intrare invalid\u0103";
      case "invalid_element":
        return `Valoare invalid\u0103 \xEEn ${issue2.origin}`;
      default:
        return `Intrare invalid\u0103`;
    }
  };
};
function ro_default() {
  return {
    localeError: error37()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ru.js
function getRussianPlural(count, one, few, many) {
  const absCount = Math.abs(count);
  const lastDigit = absCount % 10;
  const lastTwoDigits = absCount % 100;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 19) {
    return many;
  }
  if (lastDigit === 1) {
    return one;
  }
  if (lastDigit >= 2 && lastDigit <= 4) {
    return few;
  }
  return many;
}
var error38 = () => {
  const Sizable = {
    string: {
      unit: {
        one: "\u0441\u0438\u043C\u0432\u043E\u043B",
        few: "\u0441\u0438\u043C\u0432\u043E\u043B\u0430",
        many: "\u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432"
      },
      verb: "\u0438\u043C\u0435\u0442\u044C"
    },
    file: {
      unit: {
        one: "\u0431\u0430\u0439\u0442",
        few: "\u0431\u0430\u0439\u0442\u0430",
        many: "\u0431\u0430\u0439\u0442"
      },
      verb: "\u0438\u043C\u0435\u0442\u044C"
    },
    array: {
      unit: {
        one: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442",
        few: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430",
        many: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432"
      },
      verb: "\u0438\u043C\u0435\u0442\u044C"
    },
    set: {
      unit: {
        one: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442",
        few: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430",
        many: "\u044D\u043B\u0435\u043C\u0435\u043D\u0442\u043E\u0432"
      },
      verb: "\u0438\u043C\u0435\u0442\u044C"
    }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0432\u0432\u043E\u0434",
    email: "email \u0430\u0434\u0440\u0435\u0441",
    url: "URL",
    emoji: "\u044D\u043C\u043E\u0434\u0437\u0438",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \u0434\u0430\u0442\u0430 \u0438 \u0432\u0440\u0435\u043C\u044F",
    date: "ISO \u0434\u0430\u0442\u0430",
    time: "ISO \u0432\u0440\u0435\u043C\u044F",
    duration: "ISO \u0434\u043B\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C",
    ipv4: "IPv4 \u0430\u0434\u0440\u0435\u0441",
    ipv6: "IPv6 \u0430\u0434\u0440\u0435\u0441",
    cidrv4: "IPv4 \u0434\u0438\u0430\u043F\u0430\u0437\u043E\u043D",
    cidrv6: "IPv6 \u0434\u0438\u0430\u043F\u0430\u0437\u043E\u043D",
    base64: "\u0441\u0442\u0440\u043E\u043A\u0430 \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 base64",
    base64url: "\u0441\u0442\u0440\u043E\u043A\u0430 \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 base64url",
    json_string: "JSON \u0441\u0442\u0440\u043E\u043A\u0430",
    e164: "\u043D\u043E\u043C\u0435\u0440 E.164",
    jwt: "JWT",
    template_literal: "\u0432\u0432\u043E\u0434"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0447\u0438\u0441\u043B\u043E",
    array: "\u043C\u0430\u0441\u0441\u0438\u0432"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0432\u0432\u043E\u0434: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C instanceof ${issue2.expected}, \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u043E ${received}`;
        }
        return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0432\u0432\u043E\u0434: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C ${expected}, \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u043E ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0432\u0432\u043E\u0434: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C ${stringifyPrimitive(issue2.values[0])}`;
        return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0432\u0430\u0440\u0438\u0430\u043D\u0442: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0434\u043D\u043E \u0438\u0437 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          const maxValue = Number(issue2.maximum);
          const unit = getRussianPlural(maxValue, sizing.unit.one, sizing.unit.few, sizing.unit.many);
          return `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C, \u0447\u0442\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435"} \u0431\u0443\u0434\u0435\u0442 \u0438\u043C\u0435\u0442\u044C ${adj}${issue2.maximum.toString()} ${unit}`;
        }
        return `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C, \u0447\u0442\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435"} \u0431\u0443\u0434\u0435\u0442 ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          const minValue = Number(issue2.minimum);
          const unit = getRussianPlural(minValue, sizing.unit.one, sizing.unit.few, sizing.unit.many);
          return `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u0430\u043B\u0435\u043D\u044C\u043A\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C, \u0447\u0442\u043E ${issue2.origin} \u0431\u0443\u0434\u0435\u0442 \u0438\u043C\u0435\u0442\u044C ${adj}${issue2.minimum.toString()} ${unit}`;
        }
        return `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u0430\u043B\u0435\u043D\u044C\u043A\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435: \u043E\u0436\u0438\u0434\u0430\u043B\u043E\u0441\u044C, \u0447\u0442\u043E ${issue2.origin} \u0431\u0443\u0434\u0435\u0442 ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430: \u0434\u043E\u043B\u0436\u043D\u0430 \u043D\u0430\u0447\u0438\u043D\u0430\u0442\u044C\u0441\u044F \u0441 "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430: \u0434\u043E\u043B\u0436\u043D\u0430 \u0437\u0430\u043A\u0430\u043D\u0447\u0438\u0432\u0430\u0442\u044C\u0441\u044F \u043D\u0430 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430: \u0434\u043E\u043B\u0436\u043D\u0430 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u043E\u043A\u0430: \u0434\u043E\u043B\u0436\u043D\u0430 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u043E\u0432\u0430\u0442\u044C \u0448\u0430\u0431\u043B\u043E\u043D\u0443 ${_issue.pattern}`;
        return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u041D\u0435\u0432\u0435\u0440\u043D\u043E\u0435 \u0447\u0438\u0441\u043B\u043E: \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C \u043A\u0440\u0430\u0442\u043D\u044B\u043C ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\u041D\u0435\u0440\u0430\u0441\u043F\u043E\u0437\u043D\u0430\u043D\u043D${issue2.keys.length > 1 ? "\u044B\u0435" : "\u044B\u0439"} \u043A\u043B\u044E\u0447${issue2.keys.length > 1 ? "\u0438" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043A\u043B\u044E\u0447 \u0432 ${issue2.origin}`;
      case "invalid_union":
        return "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0432\u0445\u043E\u0434\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435";
      case "invalid_element":
        return `\u041D\u0435\u0432\u0435\u0440\u043D\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u0432 ${issue2.origin}`;
      default:
        return `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0432\u0445\u043E\u0434\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435`;
    }
  };
};
function ru_default() {
  return {
    localeError: error38()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/sl.js
var error39 = () => {
  const Sizable = {
    string: { unit: "znakov", verb: "imeti" },
    file: { unit: "bajtov", verb: "imeti" },
    array: { unit: "elementov", verb: "imeti" },
    set: { unit: "elementov", verb: "imeti" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "vnos",
    email: "e-po\u0161tni naslov",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datum in \u010Das",
    date: "ISO datum",
    time: "ISO \u010Das",
    duration: "ISO trajanje",
    ipv4: "IPv4 naslov",
    ipv6: "IPv6 naslov",
    cidrv4: "obseg IPv4",
    cidrv6: "obseg IPv6",
    base64: "base64 kodiran niz",
    base64url: "base64url kodiran niz",
    json_string: "JSON niz",
    e164: "E.164 \u0161tevilka",
    jwt: "JWT",
    template_literal: "vnos"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0161tevilo",
    array: "tabela"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Neveljaven vnos: pri\u010Dakovano instanceof ${issue2.expected}, prejeto ${received}`;
        }
        return `Neveljaven vnos: pri\u010Dakovano ${expected}, prejeto ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Neveljaven vnos: pri\u010Dakovano ${stringifyPrimitive(issue2.values[0])}`;
        return `Neveljavna mo\u017Enost: pri\u010Dakovano eno izmed ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Preveliko: pri\u010Dakovano, da bo ${issue2.origin ?? "vrednost"} imelo ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elementov"}`;
        return `Preveliko: pri\u010Dakovano, da bo ${issue2.origin ?? "vrednost"} ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Premajhno: pri\u010Dakovano, da bo ${issue2.origin} imelo ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Premajhno: pri\u010Dakovano, da bo ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `Neveljaven niz: mora se za\u010Deti z "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Neveljaven niz: mora se kon\u010Dati z "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Neveljaven niz: mora vsebovati "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Neveljaven niz: mora ustrezati vzorcu ${_issue.pattern}`;
        return `Neveljaven ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Neveljavno \u0161tevilo: mora biti ve\u010Dkratnik ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Neprepoznan${issue2.keys.length > 1 ? "i klju\u010Di" : " klju\u010D"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Neveljaven klju\u010D v ${issue2.origin}`;
      case "invalid_union":
        return "Neveljaven vnos";
      case "invalid_element":
        return `Neveljavna vrednost v ${issue2.origin}`;
      default:
        return "Neveljaven vnos";
    }
  };
};
function sl_default() {
  return {
    localeError: error39()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/sv.js
var error40 = () => {
  const Sizable = {
    string: { unit: "tecken", verb: "att ha" },
    file: { unit: "bytes", verb: "att ha" },
    array: { unit: "objekt", verb: "att inneh\xE5lla" },
    set: { unit: "objekt", verb: "att inneh\xE5lla" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "regulj\xE4rt uttryck",
    email: "e-postadress",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO-datum och tid",
    date: "ISO-datum",
    time: "ISO-tid",
    duration: "ISO-varaktighet",
    ipv4: "IPv4-intervall",
    ipv6: "IPv6-intervall",
    cidrv4: "IPv4-spektrum",
    cidrv6: "IPv6-spektrum",
    base64: "base64-kodad str\xE4ng",
    base64url: "base64url-kodad str\xE4ng",
    json_string: "JSON-str\xE4ng",
    e164: "E.164-nummer",
    jwt: "JWT",
    template_literal: "mall-literal"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "antal",
    array: "lista"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Ogiltig inmatning: f\xF6rv\xE4ntat instanceof ${issue2.expected}, fick ${received}`;
        }
        return `Ogiltig inmatning: f\xF6rv\xE4ntat ${expected}, fick ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Ogiltig inmatning: f\xF6rv\xE4ntat ${stringifyPrimitive(issue2.values[0])}`;
        return `Ogiltigt val: f\xF6rv\xE4ntade en av ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `F\xF6r stor(t): f\xF6rv\xE4ntade ${issue2.origin ?? "v\xE4rdet"} att ha ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "element"}`;
        }
        return `F\xF6r stor(t): f\xF6rv\xE4ntat ${issue2.origin ?? "v\xE4rdet"} att ha ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `F\xF6r lite(t): f\xF6rv\xE4ntade ${issue2.origin ?? "v\xE4rdet"} att ha ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `F\xF6r lite(t): f\xF6rv\xE4ntade ${issue2.origin ?? "v\xE4rdet"} att ha ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `Ogiltig str\xE4ng: m\xE5ste b\xF6rja med "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Ogiltig str\xE4ng: m\xE5ste sluta med "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Ogiltig str\xE4ng: m\xE5ste inneh\xE5lla "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Ogiltig str\xE4ng: m\xE5ste matcha m\xF6nstret "${_issue.pattern}"`;
        return `Ogiltig(t) ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Ogiltigt tal: m\xE5ste vara en multipel av ${issue2.divisor}`;
      case "unrecognized_keys":
        return `${issue2.keys.length > 1 ? "Ok\xE4nda nycklar" : "Ok\xE4nd nyckel"}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Ogiltig nyckel i ${issue2.origin ?? "v\xE4rdet"}`;
      case "invalid_union":
        return "Ogiltig input";
      case "invalid_element":
        return `Ogiltigt v\xE4rde i ${issue2.origin ?? "v\xE4rdet"}`;
      default:
        return `Ogiltig input`;
    }
  };
};
function sv_default() {
  return {
    localeError: error40()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ta.js
var error41 = () => {
  const Sizable = {
    string: { unit: "\u0B8E\u0BB4\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0B95\u0BCD\u0B95\u0BB3\u0BCD", verb: "\u0B95\u0BCA\u0BA3\u0BCD\u0B9F\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD" },
    file: { unit: "\u0BAA\u0BC8\u0B9F\u0BCD\u0B9F\u0BC1\u0B95\u0BB3\u0BCD", verb: "\u0B95\u0BCA\u0BA3\u0BCD\u0B9F\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD" },
    array: { unit: "\u0B89\u0BB1\u0BC1\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BB3\u0BCD", verb: "\u0B95\u0BCA\u0BA3\u0BCD\u0B9F\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD" },
    set: { unit: "\u0B89\u0BB1\u0BC1\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BB3\u0BCD", verb: "\u0B95\u0BCA\u0BA3\u0BCD\u0B9F\u0BBF\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1",
    email: "\u0BAE\u0BBF\u0BA9\u0BCD\u0BA9\u0B9E\u0BCD\u0B9A\u0BB2\u0BCD \u0BAE\u0BC1\u0B95\u0BB5\u0BB0\u0BBF",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \u0BA4\u0BC7\u0BA4\u0BBF \u0BA8\u0BC7\u0BB0\u0BAE\u0BCD",
    date: "ISO \u0BA4\u0BC7\u0BA4\u0BBF",
    time: "ISO \u0BA8\u0BC7\u0BB0\u0BAE\u0BCD",
    duration: "ISO \u0B95\u0BBE\u0BB2 \u0B85\u0BB3\u0BB5\u0BC1",
    ipv4: "IPv4 \u0BAE\u0BC1\u0B95\u0BB5\u0BB0\u0BBF",
    ipv6: "IPv6 \u0BAE\u0BC1\u0B95\u0BB5\u0BB0\u0BBF",
    cidrv4: "IPv4 \u0BB5\u0BB0\u0BAE\u0BCD\u0BAA\u0BC1",
    cidrv6: "IPv6 \u0BB5\u0BB0\u0BAE\u0BCD\u0BAA\u0BC1",
    base64: "base64-encoded \u0B9A\u0BB0\u0BAE\u0BCD",
    base64url: "base64url-encoded \u0B9A\u0BB0\u0BAE\u0BCD",
    json_string: "JSON \u0B9A\u0BB0\u0BAE\u0BCD",
    e164: "E.164 \u0B8E\u0BA3\u0BCD",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0B8E\u0BA3\u0BCD",
    array: "\u0B85\u0BA3\u0BBF",
    null: "\u0BB5\u0BC6\u0BB1\u0BC1\u0BAE\u0BC8"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 instanceof ${issue2.expected}, \u0BAA\u0BC6\u0BB1\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${received}`;
        }
        return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${expected}, \u0BAA\u0BC6\u0BB1\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${stringifyPrimitive(issue2.values[0])}`;
        return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0BB5\u0BBF\u0BB0\u0BC1\u0BAA\u0BCD\u0BAA\u0BAE\u0BCD: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${joinValues(issue2.values, "|")} \u0B87\u0BB2\u0BCD \u0B92\u0BA9\u0BCD\u0BB1\u0BC1`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0BAE\u0BBF\u0B95 \u0BAA\u0BC6\u0BB0\u0BBF\u0BAF\u0BA4\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.origin ?? "\u0BAE\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0B89\u0BB1\u0BC1\u0BAA\u0BCD\u0BAA\u0BC1\u0B95\u0BB3\u0BCD"} \u0B86\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
        }
        return `\u0BAE\u0BBF\u0B95 \u0BAA\u0BC6\u0BB0\u0BBF\u0BAF\u0BA4\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.origin ?? "\u0BAE\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1"} ${adj}${issue2.maximum.toString()} \u0B86\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0BAE\u0BBF\u0B95\u0B9A\u0BCD \u0B9A\u0BBF\u0BB1\u0BBF\u0BAF\u0BA4\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit} \u0B86\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
        }
        return `\u0BAE\u0BBF\u0B95\u0B9A\u0BCD \u0B9A\u0BBF\u0BB1\u0BBF\u0BAF\u0BA4\u0BC1: \u0B8E\u0BA4\u0BBF\u0BB0\u0BCD\u0BAA\u0BBE\u0BB0\u0BCD\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 ${issue2.origin} ${adj}${issue2.minimum.toString()} \u0B86\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B9A\u0BB0\u0BAE\u0BCD: "${_issue.prefix}" \u0B87\u0BB2\u0BCD \u0BA4\u0BCA\u0B9F\u0B99\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
        if (_issue.format === "ends_with")
          return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B9A\u0BB0\u0BAE\u0BCD: "${_issue.suffix}" \u0B87\u0BB2\u0BCD \u0BAE\u0BC1\u0B9F\u0BBF\u0BB5\u0B9F\u0BC8\u0BAF \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
        if (_issue.format === "includes")
          return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B9A\u0BB0\u0BAE\u0BCD: "${_issue.includes}" \u0B90 \u0B89\u0BB3\u0BCD\u0BB3\u0B9F\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
        if (_issue.format === "regex")
          return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B9A\u0BB0\u0BAE\u0BCD: ${_issue.pattern} \u0BAE\u0BC1\u0BB1\u0BC8\u0BAA\u0BBE\u0B9F\u0BCD\u0B9F\u0BC1\u0B9F\u0BA9\u0BCD \u0BAA\u0BCA\u0BB0\u0BC1\u0BA8\u0BCD\u0BA4 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
        return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B8E\u0BA3\u0BCD: ${issue2.divisor} \u0B87\u0BA9\u0BCD \u0BAA\u0BB2\u0BAE\u0BBE\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95 \u0BB5\u0BC7\u0BA3\u0BCD\u0B9F\u0BC1\u0BAE\u0BCD`;
      case "unrecognized_keys":
        return `\u0B85\u0B9F\u0BC8\u0BAF\u0BBE\u0BB3\u0BAE\u0BCD \u0BA4\u0BC6\u0BB0\u0BBF\u0BAF\u0BBE\u0BA4 \u0BB5\u0BBF\u0B9A\u0BC8${issue2.keys.length > 1 ? "\u0B95\u0BB3\u0BCD" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `${issue2.origin} \u0B87\u0BB2\u0BCD \u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0BB5\u0BBF\u0B9A\u0BC8`;
      case "invalid_union":
        return "\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1";
      case "invalid_element":
        return `${issue2.origin} \u0B87\u0BB2\u0BCD \u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0BAE\u0BA4\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1`;
      default:
        return `\u0BA4\u0BB5\u0BB1\u0BBE\u0BA9 \u0B89\u0BB3\u0BCD\u0BB3\u0BC0\u0B9F\u0BC1`;
    }
  };
};
function ta_default() {
  return {
    localeError: error41()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/th.js
var error42 = () => {
  const Sizable = {
    string: { unit: "\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23", verb: "\u0E04\u0E27\u0E23\u0E21\u0E35" },
    file: { unit: "\u0E44\u0E1A\u0E15\u0E4C", verb: "\u0E04\u0E27\u0E23\u0E21\u0E35" },
    array: { unit: "\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23", verb: "\u0E04\u0E27\u0E23\u0E21\u0E35" },
    set: { unit: "\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23", verb: "\u0E04\u0E27\u0E23\u0E21\u0E35" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E17\u0E35\u0E48\u0E1B\u0E49\u0E2D\u0E19",
    email: "\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48\u0E2D\u0E35\u0E40\u0E21\u0E25",
    url: "URL",
    emoji: "\u0E2D\u0E34\u0E42\u0E21\u0E08\u0E34",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "\u0E27\u0E31\u0E19\u0E17\u0E35\u0E48\u0E40\u0E27\u0E25\u0E32\u0E41\u0E1A\u0E1A ISO",
    date: "\u0E27\u0E31\u0E19\u0E17\u0E35\u0E48\u0E41\u0E1A\u0E1A ISO",
    time: "\u0E40\u0E27\u0E25\u0E32\u0E41\u0E1A\u0E1A ISO",
    duration: "\u0E0A\u0E48\u0E27\u0E07\u0E40\u0E27\u0E25\u0E32\u0E41\u0E1A\u0E1A ISO",
    ipv4: "\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48 IPv4",
    ipv6: "\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48 IPv6",
    cidrv4: "\u0E0A\u0E48\u0E27\u0E07 IP \u0E41\u0E1A\u0E1A IPv4",
    cidrv6: "\u0E0A\u0E48\u0E27\u0E07 IP \u0E41\u0E1A\u0E1A IPv6",
    base64: "\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E41\u0E1A\u0E1A Base64",
    base64url: "\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E41\u0E1A\u0E1A Base64 \u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A URL",
    json_string: "\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E41\u0E1A\u0E1A JSON",
    e164: "\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E42\u0E17\u0E23\u0E28\u0E31\u0E1E\u0E17\u0E4C\u0E23\u0E30\u0E2B\u0E27\u0E48\u0E32\u0E07\u0E1B\u0E23\u0E30\u0E40\u0E17\u0E28 (E.164)",
    jwt: "\u0E42\u0E17\u0E40\u0E04\u0E19 JWT",
    template_literal: "\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E17\u0E35\u0E48\u0E1B\u0E49\u0E2D\u0E19"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02",
    array: "\u0E2D\u0E32\u0E23\u0E4C\u0E40\u0E23\u0E22\u0E4C (Array)",
    null: "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E04\u0E48\u0E32 (null)"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u0E1B\u0E23\u0E30\u0E40\u0E20\u0E17\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E04\u0E27\u0E23\u0E40\u0E1B\u0E47\u0E19 instanceof ${issue2.expected} \u0E41\u0E15\u0E48\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A ${received}`;
        }
        return `\u0E1B\u0E23\u0E30\u0E40\u0E20\u0E17\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E04\u0E27\u0E23\u0E40\u0E1B\u0E47\u0E19 ${expected} \u0E41\u0E15\u0E48\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u0E04\u0E48\u0E32\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E04\u0E27\u0E23\u0E40\u0E1B\u0E47\u0E19 ${stringifyPrimitive(issue2.values[0])}`;
        return `\u0E15\u0E31\u0E27\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E04\u0E27\u0E23\u0E40\u0E1B\u0E47\u0E19\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E43\u0E19 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "\u0E44\u0E21\u0E48\u0E40\u0E01\u0E34\u0E19" : "\u0E19\u0E49\u0E2D\u0E22\u0E01\u0E27\u0E48\u0E32";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u0E40\u0E01\u0E34\u0E19\u0E01\u0E33\u0E2B\u0E19\u0E14: ${issue2.origin ?? "\u0E04\u0E48\u0E32"} \u0E04\u0E27\u0E23\u0E21\u0E35${adj} ${issue2.maximum.toString()} ${sizing.unit ?? "\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23"}`;
        return `\u0E40\u0E01\u0E34\u0E19\u0E01\u0E33\u0E2B\u0E19\u0E14: ${issue2.origin ?? "\u0E04\u0E48\u0E32"} \u0E04\u0E27\u0E23\u0E21\u0E35${adj} ${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? "\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22" : "\u0E21\u0E32\u0E01\u0E01\u0E27\u0E48\u0E32";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0E19\u0E49\u0E2D\u0E22\u0E01\u0E27\u0E48\u0E32\u0E01\u0E33\u0E2B\u0E19\u0E14: ${issue2.origin} \u0E04\u0E27\u0E23\u0E21\u0E35${adj} ${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u0E19\u0E49\u0E2D\u0E22\u0E01\u0E27\u0E48\u0E32\u0E01\u0E33\u0E2B\u0E19\u0E14: ${issue2.origin} \u0E04\u0E27\u0E23\u0E21\u0E35${adj} ${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E15\u0E49\u0E2D\u0E07\u0E02\u0E36\u0E49\u0E19\u0E15\u0E49\u0E19\u0E14\u0E49\u0E27\u0E22 "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E15\u0E49\u0E2D\u0E07\u0E25\u0E07\u0E17\u0E49\u0E32\u0E22\u0E14\u0E49\u0E27\u0E22 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E15\u0E49\u0E2D\u0E07\u0E21\u0E35 "${_issue.includes}" \u0E2D\u0E22\u0E39\u0E48\u0E43\u0E19\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21`;
        if (_issue.format === "regex")
          return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E15\u0E49\u0E2D\u0E07\u0E15\u0E23\u0E07\u0E01\u0E31\u0E1A\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E17\u0E35\u0E48\u0E01\u0E33\u0E2B\u0E19\u0E14 ${_issue.pattern}`;
        return `\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E08\u0E33\u0E19\u0E27\u0E19\u0E17\u0E35\u0E48\u0E2B\u0E32\u0E23\u0E14\u0E49\u0E27\u0E22 ${issue2.divisor} \u0E44\u0E14\u0E49\u0E25\u0E07\u0E15\u0E31\u0E27`;
      case "unrecognized_keys":
        return `\u0E1E\u0E1A\u0E04\u0E35\u0E22\u0E4C\u0E17\u0E35\u0E48\u0E44\u0E21\u0E48\u0E23\u0E39\u0E49\u0E08\u0E31\u0E01: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u0E04\u0E35\u0E22\u0E4C\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07\u0E43\u0E19 ${issue2.origin}`;
      case "invalid_union":
        return "\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07: \u0E44\u0E21\u0E48\u0E15\u0E23\u0E07\u0E01\u0E31\u0E1A\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E22\u0E39\u0E40\u0E19\u0E35\u0E22\u0E19\u0E17\u0E35\u0E48\u0E01\u0E33\u0E2B\u0E19\u0E14\u0E44\u0E27\u0E49";
      case "invalid_element":
        return `\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07\u0E43\u0E19 ${issue2.origin}`;
      default:
        return `\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07`;
    }
  };
};
function th_default() {
  return {
    localeError: error42()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/tr.js
var error43 = () => {
  const Sizable = {
    string: { unit: "karakter", verb: "olmal\u0131" },
    file: { unit: "bayt", verb: "olmal\u0131" },
    array: { unit: "\xF6\u011Fe", verb: "olmal\u0131" },
    set: { unit: "\xF6\u011Fe", verb: "olmal\u0131" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "girdi",
    email: "e-posta adresi",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO tarih ve saat",
    date: "ISO tarih",
    time: "ISO saat",
    duration: "ISO s\xFCre",
    ipv4: "IPv4 adresi",
    ipv6: "IPv6 adresi",
    cidrv4: "IPv4 aral\u0131\u011F\u0131",
    cidrv6: "IPv6 aral\u0131\u011F\u0131",
    base64: "base64 ile \u015Fifrelenmi\u015F metin",
    base64url: "base64url ile \u015Fifrelenmi\u015F metin",
    json_string: "JSON dizesi",
    e164: "E.164 say\u0131s\u0131",
    jwt: "JWT",
    template_literal: "\u015Eablon dizesi"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Ge\xE7ersiz de\u011Fer: beklenen instanceof ${issue2.expected}, al\u0131nan ${received}`;
        }
        return `Ge\xE7ersiz de\u011Fer: beklenen ${expected}, al\u0131nan ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Ge\xE7ersiz de\u011Fer: beklenen ${stringifyPrimitive(issue2.values[0])}`;
        return `Ge\xE7ersiz se\xE7enek: a\u015Fa\u011F\u0131dakilerden biri olmal\u0131: ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\xC7ok b\xFCy\xFCk: beklenen ${issue2.origin ?? "de\u011Fer"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\xF6\u011Fe"}`;
        return `\xC7ok b\xFCy\xFCk: beklenen ${issue2.origin ?? "de\u011Fer"} ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\xC7ok k\xFC\xE7\xFCk: beklenen ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        return `\xC7ok k\xFC\xE7\xFCk: beklenen ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Ge\xE7ersiz metin: "${_issue.prefix}" ile ba\u015Flamal\u0131`;
        if (_issue.format === "ends_with")
          return `Ge\xE7ersiz metin: "${_issue.suffix}" ile bitmeli`;
        if (_issue.format === "includes")
          return `Ge\xE7ersiz metin: "${_issue.includes}" i\xE7ermeli`;
        if (_issue.format === "regex")
          return `Ge\xE7ersiz metin: ${_issue.pattern} desenine uymal\u0131`;
        return `Ge\xE7ersiz ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Ge\xE7ersiz say\u0131: ${issue2.divisor} ile tam b\xF6l\xFCnebilmeli`;
      case "unrecognized_keys":
        return `Tan\u0131nmayan anahtar${issue2.keys.length > 1 ? "lar" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `${issue2.origin} i\xE7inde ge\xE7ersiz anahtar`;
      case "invalid_union":
        return "Ge\xE7ersiz de\u011Fer";
      case "invalid_element":
        return `${issue2.origin} i\xE7inde ge\xE7ersiz de\u011Fer`;
      default:
        return `Ge\xE7ersiz de\u011Fer`;
    }
  };
};
function tr_default() {
  return {
    localeError: error43()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/uk.js
var error44 = () => {
  const Sizable = {
    string: { unit: "\u0441\u0438\u043C\u0432\u043E\u043B\u0456\u0432", verb: "\u043C\u0430\u0442\u0438\u043C\u0435" },
    file: { unit: "\u0431\u0430\u0439\u0442\u0456\u0432", verb: "\u043C\u0430\u0442\u0438\u043C\u0435" },
    array: { unit: "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0456\u0432", verb: "\u043C\u0430\u0442\u0438\u043C\u0435" },
    set: { unit: "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0456\u0432", verb: "\u043C\u0430\u0442\u0438\u043C\u0435" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456",
    email: "\u0430\u0434\u0440\u0435\u0441\u0430 \u0435\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u043E\u0457 \u043F\u043E\u0448\u0442\u0438",
    url: "URL",
    emoji: "\u0435\u043C\u043E\u0434\u0437\u0456",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "\u0434\u0430\u0442\u0430 \u0442\u0430 \u0447\u0430\u0441 ISO",
    date: "\u0434\u0430\u0442\u0430 ISO",
    time: "\u0447\u0430\u0441 ISO",
    duration: "\u0442\u0440\u0438\u0432\u0430\u043B\u0456\u0441\u0442\u044C ISO",
    ipv4: "\u0430\u0434\u0440\u0435\u0441\u0430 IPv4",
    ipv6: "\u0430\u0434\u0440\u0435\u0441\u0430 IPv6",
    cidrv4: "\u0434\u0456\u0430\u043F\u0430\u0437\u043E\u043D IPv4",
    cidrv6: "\u0434\u0456\u0430\u043F\u0430\u0437\u043E\u043D IPv6",
    base64: "\u0440\u044F\u0434\u043E\u043A \u0443 \u043A\u043E\u0434\u0443\u0432\u0430\u043D\u043D\u0456 base64",
    base64url: "\u0440\u044F\u0434\u043E\u043A \u0443 \u043A\u043E\u0434\u0443\u0432\u0430\u043D\u043D\u0456 base64url",
    json_string: "\u0440\u044F\u0434\u043E\u043A JSON",
    e164: "\u043D\u043E\u043C\u0435\u0440 E.164",
    jwt: "JWT",
    template_literal: "\u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0447\u0438\u0441\u043B\u043E",
    array: "\u043C\u0430\u0441\u0438\u0432"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F instanceof ${issue2.expected}, \u043E\u0442\u0440\u0438\u043C\u0430\u043D\u043E ${received}`;
        }
        return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F ${expected}, \u043E\u0442\u0440\u0438\u043C\u0430\u043D\u043E ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F ${stringifyPrimitive(issue2.values[0])}`;
        return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0430 \u043E\u043F\u0446\u0456\u044F: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F \u043E\u0434\u043D\u0435 \u0437 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u0417\u0430\u043D\u0430\u0434\u0442\u043E \u0432\u0435\u043B\u0438\u043A\u0435: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F, \u0449\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F"} ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0435\u043B\u0435\u043C\u0435\u043D\u0442\u0456\u0432"}`;
        return `\u0417\u0430\u043D\u0430\u0434\u0442\u043E \u0432\u0435\u043B\u0438\u043A\u0435: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F, \u0449\u043E ${issue2.origin ?? "\u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F"} \u0431\u0443\u0434\u0435 ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0417\u0430\u043D\u0430\u0434\u0442\u043E \u043C\u0430\u043B\u0435: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F, \u0449\u043E ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u0417\u0430\u043D\u0430\u0434\u0442\u043E \u043C\u0430\u043B\u0435: \u043E\u0447\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F, \u0449\u043E ${issue2.origin} \u0431\u0443\u0434\u0435 ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u0440\u044F\u0434\u043E\u043A: \u043F\u043E\u0432\u0438\u043D\u0435\u043D \u043F\u043E\u0447\u0438\u043D\u0430\u0442\u0438\u0441\u044F \u0437 "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u0440\u044F\u0434\u043E\u043A: \u043F\u043E\u0432\u0438\u043D\u0435\u043D \u0437\u0430\u043A\u0456\u043D\u0447\u0443\u0432\u0430\u0442\u0438\u0441\u044F \u043D\u0430 "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u0440\u044F\u0434\u043E\u043A: \u043F\u043E\u0432\u0438\u043D\u0435\u043D \u043C\u0456\u0441\u0442\u0438\u0442\u0438 "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u0440\u044F\u0434\u043E\u043A: \u043F\u043E\u0432\u0438\u043D\u0435\u043D \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u0442\u0438 \u0448\u0430\u0431\u043B\u043E\u043D\u0443 ${_issue.pattern}`;
        return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0435 \u0447\u0438\u0441\u043B\u043E: \u043F\u043E\u0432\u0438\u043D\u043D\u043E \u0431\u0443\u0442\u0438 \u043A\u0440\u0430\u0442\u043D\u0438\u043C ${issue2.divisor}`;
      case "unrecognized_keys":
        return `\u041D\u0435\u0440\u043E\u0437\u043F\u0456\u0437\u043D\u0430\u043D\u0438\u0439 \u043A\u043B\u044E\u0447${issue2.keys.length > 1 ? "\u0456" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0438\u0439 \u043A\u043B\u044E\u0447 \u0443 ${issue2.origin}`;
      case "invalid_union":
        return "\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456";
      case "invalid_element":
        return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F \u0443 ${issue2.origin}`;
      default:
        return `\u041D\u0435\u043F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u0456 \u0432\u0445\u0456\u0434\u043D\u0456 \u0434\u0430\u043D\u0456`;
    }
  };
};
function uk_default() {
  return {
    localeError: error44()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ua.js
function ua_default() {
  return uk_default();
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/ur.js
var error45 = () => {
  const Sizable = {
    string: { unit: "\u062D\u0631\u0648\u0641", verb: "\u06C1\u0648\u0646\u0627" },
    file: { unit: "\u0628\u0627\u0626\u0679\u0633", verb: "\u06C1\u0648\u0646\u0627" },
    array: { unit: "\u0622\u0626\u0679\u0645\u0632", verb: "\u06C1\u0648\u0646\u0627" },
    set: { unit: "\u0622\u0626\u0679\u0645\u0632", verb: "\u06C1\u0648\u0646\u0627" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0627\u0646 \u067E\u0679",
    email: "\u0627\u06CC \u0645\u06CC\u0644 \u0627\u06CC\u0688\u0631\u06CC\u0633",
    url: "\u06CC\u0648 \u0622\u0631 \u0627\u06CC\u0644",
    emoji: "\u0627\u06CC\u0645\u0648\u062C\u06CC",
    uuid: "\u06CC\u0648 \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC",
    uuidv4: "\u06CC\u0648 \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC \u0648\u06CC 4",
    uuidv6: "\u06CC\u0648 \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC \u0648\u06CC 6",
    nanoid: "\u0646\u06CC\u0646\u0648 \u0622\u0626\u06CC \u0688\u06CC",
    guid: "\u062C\u06CC \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC",
    cuid: "\u0633\u06CC \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC",
    cuid2: "\u0633\u06CC \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC 2",
    ulid: "\u06CC\u0648 \u0627\u06CC\u0644 \u0622\u0626\u06CC \u0688\u06CC",
    xid: "\u0627\u06CC\u06A9\u0633 \u0622\u0626\u06CC \u0688\u06CC",
    ksuid: "\u06A9\u06D2 \u0627\u06CC\u0633 \u06CC\u0648 \u0622\u0626\u06CC \u0688\u06CC",
    datetime: "\u0622\u0626\u06CC \u0627\u06CC\u0633 \u0627\u0648 \u0688\u06CC\u0679 \u0679\u0627\u0626\u0645",
    date: "\u0622\u0626\u06CC \u0627\u06CC\u0633 \u0627\u0648 \u062A\u0627\u0631\u06CC\u062E",
    time: "\u0622\u0626\u06CC \u0627\u06CC\u0633 \u0627\u0648 \u0648\u0642\u062A",
    duration: "\u0622\u0626\u06CC \u0627\u06CC\u0633 \u0627\u0648 \u0645\u062F\u062A",
    ipv4: "\u0622\u0626\u06CC \u067E\u06CC \u0648\u06CC 4 \u0627\u06CC\u0688\u0631\u06CC\u0633",
    ipv6: "\u0622\u0626\u06CC \u067E\u06CC \u0648\u06CC 6 \u0627\u06CC\u0688\u0631\u06CC\u0633",
    cidrv4: "\u0622\u0626\u06CC \u067E\u06CC \u0648\u06CC 4 \u0631\u06CC\u0646\u062C",
    cidrv6: "\u0622\u0626\u06CC \u067E\u06CC \u0648\u06CC 6 \u0631\u06CC\u0646\u062C",
    base64: "\u0628\u06CC\u0633 64 \u0627\u0646 \u06A9\u0648\u0688\u0688 \u0633\u0679\u0631\u0646\u06AF",
    base64url: "\u0628\u06CC\u0633 64 \u06CC\u0648 \u0622\u0631 \u0627\u06CC\u0644 \u0627\u0646 \u06A9\u0648\u0688\u0688 \u0633\u0679\u0631\u0646\u06AF",
    json_string: "\u062C\u06D2 \u0627\u06CC\u0633 \u0627\u0648 \u0627\u06CC\u0646 \u0633\u0679\u0631\u0646\u06AF",
    e164: "\u0627\u06CC 164 \u0646\u0645\u0628\u0631",
    jwt: "\u062C\u06D2 \u0688\u0628\u0644\u06CC\u0648 \u0679\u06CC",
    template_literal: "\u0627\u0646 \u067E\u0679"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u0646\u0645\u0628\u0631",
    array: "\u0622\u0631\u06D2",
    null: "\u0646\u0644"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679: instanceof ${issue2.expected} \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627\u060C ${received} \u0645\u0648\u0635\u0648\u0644 \u06C1\u0648\u0627`;
        }
        return `\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679: ${expected} \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627\u060C ${received} \u0645\u0648\u0635\u0648\u0644 \u06C1\u0648\u0627`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679: ${stringifyPrimitive(issue2.values[0])} \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627`;
        return `\u063A\u0644\u0637 \u0622\u067E\u0634\u0646: ${joinValues(issue2.values, "|")} \u0645\u06CC\u06BA \u0633\u06D2 \u0627\u06CC\u06A9 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u0628\u06C1\u062A \u0628\u0691\u0627: ${issue2.origin ?? "\u0648\u06CC\u0644\u06CC\u0648"} \u06A9\u06D2 ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u0639\u0646\u0627\u0635\u0631"} \u06C1\u0648\u0646\u06D2 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u06D2`;
        return `\u0628\u06C1\u062A \u0628\u0691\u0627: ${issue2.origin ?? "\u0648\u06CC\u0644\u06CC\u0648"} \u06A9\u0627 ${adj}${issue2.maximum.toString()} \u06C1\u0648\u0646\u0627 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u0628\u06C1\u062A \u0686\u06BE\u0648\u0679\u0627: ${issue2.origin} \u06A9\u06D2 ${adj}${issue2.minimum.toString()} ${sizing.unit} \u06C1\u0648\u0646\u06D2 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u06D2`;
        }
        return `\u0628\u06C1\u062A \u0686\u06BE\u0648\u0679\u0627: ${issue2.origin} \u06A9\u0627 ${adj}${issue2.minimum.toString()} \u06C1\u0648\u0646\u0627 \u0645\u062A\u0648\u0642\u0639 \u062A\u06BE\u0627`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u063A\u0644\u0637 \u0633\u0679\u0631\u0646\u06AF: "${_issue.prefix}" \u0633\u06D2 \u0634\u0631\u0648\u0639 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
        }
        if (_issue.format === "ends_with")
          return `\u063A\u0644\u0637 \u0633\u0679\u0631\u0646\u06AF: "${_issue.suffix}" \u067E\u0631 \u062E\u062A\u0645 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
        if (_issue.format === "includes")
          return `\u063A\u0644\u0637 \u0633\u0679\u0631\u0646\u06AF: "${_issue.includes}" \u0634\u0627\u0645\u0644 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
        if (_issue.format === "regex")
          return `\u063A\u0644\u0637 \u0633\u0679\u0631\u0646\u06AF: \u067E\u06CC\u0679\u0631\u0646 ${_issue.pattern} \u0633\u06D2 \u0645\u06CC\u0686 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
        return `\u063A\u0644\u0637 ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u063A\u0644\u0637 \u0646\u0645\u0628\u0631: ${issue2.divisor} \u06A9\u0627 \u0645\u0636\u0627\u0639\u0641 \u06C1\u0648\u0646\u0627 \u0686\u0627\u06C1\u06CC\u06D2`;
      case "unrecognized_keys":
        return `\u063A\u06CC\u0631 \u062A\u0633\u0644\u06CC\u0645 \u0634\u062F\u06C1 \u06A9\u06CC${issue2.keys.length > 1 ? "\u0632" : ""}: ${joinValues(issue2.keys, "\u060C ")}`;
      case "invalid_key":
        return `${issue2.origin} \u0645\u06CC\u06BA \u063A\u0644\u0637 \u06A9\u06CC`;
      case "invalid_union":
        return "\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679";
      case "invalid_element":
        return `${issue2.origin} \u0645\u06CC\u06BA \u063A\u0644\u0637 \u0648\u06CC\u0644\u06CC\u0648`;
      default:
        return `\u063A\u0644\u0637 \u0627\u0646 \u067E\u0679`;
    }
  };
};
function ur_default() {
  return {
    localeError: error45()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/uz.js
var error46 = () => {
  const Sizable = {
    string: { unit: "belgi", verb: "bo\u2018lishi kerak" },
    file: { unit: "bayt", verb: "bo\u2018lishi kerak" },
    array: { unit: "element", verb: "bo\u2018lishi kerak" },
    set: { unit: "element", verb: "bo\u2018lishi kerak" },
    map: { unit: "yozuv", verb: "bo\u2018lishi kerak" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "kirish",
    email: "elektron pochta manzili",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO sana va vaqti",
    date: "ISO sana",
    time: "ISO vaqt",
    duration: "ISO davomiylik",
    ipv4: "IPv4 manzil",
    ipv6: "IPv6 manzil",
    mac: "MAC manzil",
    cidrv4: "IPv4 diapazon",
    cidrv6: "IPv6 diapazon",
    base64: "base64 kodlangan satr",
    base64url: "base64url kodlangan satr",
    json_string: "JSON satr",
    e164: "E.164 raqam",
    jwt: "JWT",
    template_literal: "kirish"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "raqam",
    array: "massiv"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `Noto\u2018g\u2018ri kirish: kutilgan instanceof ${issue2.expected}, qabul qilingan ${received}`;
        }
        return `Noto\u2018g\u2018ri kirish: kutilgan ${expected}, qabul qilingan ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `Noto\u2018g\u2018ri kirish: kutilgan ${stringifyPrimitive(issue2.values[0])}`;
        return `Noto\u2018g\u2018ri variant: quyidagilardan biri kutilgan ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Juda katta: kutilgan ${issue2.origin ?? "qiymat"} ${adj}${issue2.maximum.toString()} ${sizing.unit} ${sizing.verb}`;
        return `Juda katta: kutilgan ${issue2.origin ?? "qiymat"} ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Juda kichik: kutilgan ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit} ${sizing.verb}`;
        }
        return `Juda kichik: kutilgan ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Noto\u2018g\u2018ri satr: "${_issue.prefix}" bilan boshlanishi kerak`;
        if (_issue.format === "ends_with")
          return `Noto\u2018g\u2018ri satr: "${_issue.suffix}" bilan tugashi kerak`;
        if (_issue.format === "includes")
          return `Noto\u2018g\u2018ri satr: "${_issue.includes}" ni o\u2018z ichiga olishi kerak`;
        if (_issue.format === "regex")
          return `Noto\u2018g\u2018ri satr: ${_issue.pattern} shabloniga mos kelishi kerak`;
        return `Noto\u2018g\u2018ri ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `Noto\u2018g\u2018ri raqam: ${issue2.divisor} ning karralisi bo\u2018lishi kerak`;
      case "unrecognized_keys":
        return `Noma\u2019lum kalit${issue2.keys.length > 1 ? "lar" : ""}: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `${issue2.origin} dagi kalit noto\u2018g\u2018ri`;
      case "invalid_union":
        return "Noto\u2018g\u2018ri kirish";
      case "invalid_element":
        return `${issue2.origin} da noto\u2018g\u2018ri qiymat`;
      default:
        return `Noto\u2018g\u2018ri kirish`;
    }
  };
};
function uz_default() {
  return {
    localeError: error46()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/vi.js
var error47 = () => {
  const Sizable = {
    string: { unit: "k\xFD t\u1EF1", verb: "c\xF3" },
    file: { unit: "byte", verb: "c\xF3" },
    array: { unit: "ph\u1EA7n t\u1EED", verb: "c\xF3" },
    set: { unit: "ph\u1EA7n t\u1EED", verb: "c\xF3" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u0111\u1EA7u v\xE0o",
    email: "\u0111\u1ECBa ch\u1EC9 email",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ng\xE0y gi\u1EDD ISO",
    date: "ng\xE0y ISO",
    time: "gi\u1EDD ISO",
    duration: "kho\u1EA3ng th\u1EDDi gian ISO",
    ipv4: "\u0111\u1ECBa ch\u1EC9 IPv4",
    ipv6: "\u0111\u1ECBa ch\u1EC9 IPv6",
    cidrv4: "d\u1EA3i IPv4",
    cidrv6: "d\u1EA3i IPv6",
    base64: "chu\u1ED7i m\xE3 h\xF3a base64",
    base64url: "chu\u1ED7i m\xE3 h\xF3a base64url",
    json_string: "chu\u1ED7i JSON",
    e164: "s\u1ED1 E.164",
    jwt: "JWT",
    template_literal: "\u0111\u1EA7u v\xE0o"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "s\u1ED1",
    array: "m\u1EA3ng"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7: mong \u0111\u1EE3i instanceof ${issue2.expected}, nh\u1EADn \u0111\u01B0\u1EE3c ${received}`;
        }
        return `\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7: mong \u0111\u1EE3i ${expected}, nh\u1EADn \u0111\u01B0\u1EE3c ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7: mong \u0111\u1EE3i ${stringifyPrimitive(issue2.values[0])}`;
        return `T\xF9y ch\u1ECDn kh\xF4ng h\u1EE3p l\u1EC7: mong \u0111\u1EE3i m\u1ED9t trong c\xE1c gi\xE1 tr\u1ECB ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `Qu\xE1 l\u1EDBn: mong \u0111\u1EE3i ${issue2.origin ?? "gi\xE1 tr\u1ECB"} ${sizing.verb} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "ph\u1EA7n t\u1EED"}`;
        return `Qu\xE1 l\u1EDBn: mong \u0111\u1EE3i ${issue2.origin ?? "gi\xE1 tr\u1ECB"} ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `Qu\xE1 nh\u1ECF: mong \u0111\u1EE3i ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `Qu\xE1 nh\u1ECF: mong \u0111\u1EE3i ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `Chu\u1ED7i kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i b\u1EAFt \u0111\u1EA7u b\u1EB1ng "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `Chu\u1ED7i kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i k\u1EBFt th\xFAc b\u1EB1ng "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Chu\u1ED7i kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i bao g\u1ED3m "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Chu\u1ED7i kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i kh\u1EDBp v\u1EDBi m\u1EABu ${_issue.pattern}`;
        return `${FormatDictionary[_issue.format] ?? issue2.format} kh\xF4ng h\u1EE3p l\u1EC7`;
      }
      case "not_multiple_of":
        return `S\u1ED1 kh\xF4ng h\u1EE3p l\u1EC7: ph\u1EA3i l\xE0 b\u1ED9i s\u1ED1 c\u1EE7a ${issue2.divisor}`;
      case "unrecognized_keys":
        return `Kh\xF3a kh\xF4ng \u0111\u01B0\u1EE3c nh\u1EADn d\u1EA1ng: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `Kh\xF3a kh\xF4ng h\u1EE3p l\u1EC7 trong ${issue2.origin}`;
      case "invalid_union":
        return "\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7";
      case "invalid_element":
        return `Gi\xE1 tr\u1ECB kh\xF4ng h\u1EE3p l\u1EC7 trong ${issue2.origin}`;
      default:
        return `\u0110\u1EA7u v\xE0o kh\xF4ng h\u1EE3p l\u1EC7`;
    }
  };
};
function vi_default() {
  return {
    localeError: error47()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/zh-CN.js
var error48 = () => {
  const Sizable = {
    string: { unit: "\u5B57\u7B26", verb: "\u5305\u542B" },
    file: { unit: "\u5B57\u8282", verb: "\u5305\u542B" },
    array: { unit: "\u9879", verb: "\u5305\u542B" },
    set: { unit: "\u9879", verb: "\u5305\u542B" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u8F93\u5165",
    email: "\u7535\u5B50\u90AE\u4EF6",
    url: "URL",
    emoji: "\u8868\u60C5\u7B26\u53F7",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO\u65E5\u671F\u65F6\u95F4",
    date: "ISO\u65E5\u671F",
    time: "ISO\u65F6\u95F4",
    duration: "ISO\u65F6\u957F",
    ipv4: "IPv4\u5730\u5740",
    ipv6: "IPv6\u5730\u5740",
    cidrv4: "IPv4\u7F51\u6BB5",
    cidrv6: "IPv6\u7F51\u6BB5",
    base64: "base64\u7F16\u7801\u5B57\u7B26\u4E32",
    base64url: "base64url\u7F16\u7801\u5B57\u7B26\u4E32",
    json_string: "JSON\u5B57\u7B26\u4E32",
    e164: "E.164\u53F7\u7801",
    jwt: "JWT",
    template_literal: "\u8F93\u5165"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "\u6570\u5B57",
    array: "\u6570\u7EC4",
    null: "\u7A7A\u503C(null)"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u65E0\u6548\u8F93\u5165\uFF1A\u671F\u671B instanceof ${issue2.expected}\uFF0C\u5B9E\u9645\u63A5\u6536 ${received}`;
        }
        return `\u65E0\u6548\u8F93\u5165\uFF1A\u671F\u671B ${expected}\uFF0C\u5B9E\u9645\u63A5\u6536 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u65E0\u6548\u8F93\u5165\uFF1A\u671F\u671B ${stringifyPrimitive(issue2.values[0])}`;
        return `\u65E0\u6548\u9009\u9879\uFF1A\u671F\u671B\u4EE5\u4E0B\u4E4B\u4E00 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u6570\u503C\u8FC7\u5927\uFF1A\u671F\u671B ${issue2.origin ?? "\u503C"} ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u4E2A\u5143\u7D20"}`;
        return `\u6570\u503C\u8FC7\u5927\uFF1A\u671F\u671B ${issue2.origin ?? "\u503C"} ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u6570\u503C\u8FC7\u5C0F\uFF1A\u671F\u671B ${issue2.origin} ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u6570\u503C\u8FC7\u5C0F\uFF1A\u671F\u671B ${issue2.origin} ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u65E0\u6548\u5B57\u7B26\u4E32\uFF1A\u5FC5\u987B\u4EE5 "${_issue.prefix}" \u5F00\u5934`;
        if (_issue.format === "ends_with")
          return `\u65E0\u6548\u5B57\u7B26\u4E32\uFF1A\u5FC5\u987B\u4EE5 "${_issue.suffix}" \u7ED3\u5C3E`;
        if (_issue.format === "includes")
          return `\u65E0\u6548\u5B57\u7B26\u4E32\uFF1A\u5FC5\u987B\u5305\u542B "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u65E0\u6548\u5B57\u7B26\u4E32\uFF1A\u5FC5\u987B\u6EE1\u8DB3\u6B63\u5219\u8868\u8FBE\u5F0F ${_issue.pattern}`;
        return `\u65E0\u6548${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u65E0\u6548\u6570\u5B57\uFF1A\u5FC5\u987B\u662F ${issue2.divisor} \u7684\u500D\u6570`;
      case "unrecognized_keys":
        return `\u51FA\u73B0\u672A\u77E5\u7684\u952E(key): ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `${issue2.origin} \u4E2D\u7684\u952E(key)\u65E0\u6548`;
      case "invalid_union":
        return "\u65E0\u6548\u8F93\u5165";
      case "invalid_element":
        return `${issue2.origin} \u4E2D\u5305\u542B\u65E0\u6548\u503C(value)`;
      default:
        return `\u65E0\u6548\u8F93\u5165`;
    }
  };
};
function zh_CN_default() {
  return {
    localeError: error48()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/zh-TW.js
var error49 = () => {
  const Sizable = {
    string: { unit: "\u5B57\u5143", verb: "\u64C1\u6709" },
    file: { unit: "\u4F4D\u5143\u7D44", verb: "\u64C1\u6709" },
    array: { unit: "\u9805\u76EE", verb: "\u64C1\u6709" },
    set: { unit: "\u9805\u76EE", verb: "\u64C1\u6709" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u8F38\u5165",
    email: "\u90F5\u4EF6\u5730\u5740",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO \u65E5\u671F\u6642\u9593",
    date: "ISO \u65E5\u671F",
    time: "ISO \u6642\u9593",
    duration: "ISO \u671F\u9593",
    ipv4: "IPv4 \u4F4D\u5740",
    ipv6: "IPv6 \u4F4D\u5740",
    cidrv4: "IPv4 \u7BC4\u570D",
    cidrv6: "IPv6 \u7BC4\u570D",
    base64: "base64 \u7DE8\u78BC\u5B57\u4E32",
    base64url: "base64url \u7DE8\u78BC\u5B57\u4E32",
    json_string: "JSON \u5B57\u4E32",
    e164: "E.164 \u6578\u503C",
    jwt: "JWT",
    template_literal: "\u8F38\u5165"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\u7121\u6548\u7684\u8F38\u5165\u503C\uFF1A\u9810\u671F\u70BA instanceof ${issue2.expected}\uFF0C\u4F46\u6536\u5230 ${received}`;
        }
        return `\u7121\u6548\u7684\u8F38\u5165\u503C\uFF1A\u9810\u671F\u70BA ${expected}\uFF0C\u4F46\u6536\u5230 ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\u7121\u6548\u7684\u8F38\u5165\u503C\uFF1A\u9810\u671F\u70BA ${stringifyPrimitive(issue2.values[0])}`;
        return `\u7121\u6548\u7684\u9078\u9805\uFF1A\u9810\u671F\u70BA\u4EE5\u4E0B\u5176\u4E2D\u4E4B\u4E00 ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `\u6578\u503C\u904E\u5927\uFF1A\u9810\u671F ${issue2.origin ?? "\u503C"} \u61C9\u70BA ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "\u500B\u5143\u7D20"}`;
        return `\u6578\u503C\u904E\u5927\uFF1A\u9810\u671F ${issue2.origin ?? "\u503C"} \u61C9\u70BA ${adj}${issue2.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing) {
          return `\u6578\u503C\u904E\u5C0F\uFF1A\u9810\u671F ${issue2.origin} \u61C9\u70BA ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
        }
        return `\u6578\u503C\u904E\u5C0F\uFF1A\u9810\u671F ${issue2.origin} \u61C9\u70BA ${adj}${issue2.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with") {
          return `\u7121\u6548\u7684\u5B57\u4E32\uFF1A\u5FC5\u9808\u4EE5 "${_issue.prefix}" \u958B\u982D`;
        }
        if (_issue.format === "ends_with")
          return `\u7121\u6548\u7684\u5B57\u4E32\uFF1A\u5FC5\u9808\u4EE5 "${_issue.suffix}" \u7D50\u5C3E`;
        if (_issue.format === "includes")
          return `\u7121\u6548\u7684\u5B57\u4E32\uFF1A\u5FC5\u9808\u5305\u542B "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u7121\u6548\u7684\u5B57\u4E32\uFF1A\u5FC5\u9808\u7B26\u5408\u683C\u5F0F ${_issue.pattern}`;
        return `\u7121\u6548\u7684 ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `\u7121\u6548\u7684\u6578\u5B57\uFF1A\u5FC5\u9808\u70BA ${issue2.divisor} \u7684\u500D\u6578`;
      case "unrecognized_keys":
        return `\u7121\u6CD5\u8B58\u5225\u7684\u9375\u503C${issue2.keys.length > 1 ? "\u5011" : ""}\uFF1A${joinValues(issue2.keys, "\u3001")}`;
      case "invalid_key":
        return `${issue2.origin} \u4E2D\u6709\u7121\u6548\u7684\u9375\u503C`;
      case "invalid_union":
        return "\u7121\u6548\u7684\u8F38\u5165\u503C";
      case "invalid_element":
        return `${issue2.origin} \u4E2D\u6709\u7121\u6548\u7684\u503C`;
      default:
        return `\u7121\u6548\u7684\u8F38\u5165\u503C`;
    }
  };
};
function zh_TW_default() {
  return {
    localeError: error49()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/locales/yo.js
var error50 = () => {
  const Sizable = {
    string: { unit: "\xE0mi", verb: "n\xED" },
    file: { unit: "bytes", verb: "n\xED" },
    array: { unit: "nkan", verb: "n\xED" },
    set: { unit: "nkan", verb: "n\xED" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "\u1EB9\u0300r\u1ECD \xECb\xE1w\u1ECDl\xE9",
    email: "\xE0d\xEDr\u1EB9\u0301s\xEC \xECm\u1EB9\u0301l\xEC",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "\xE0k\xF3k\xF2 ISO",
    date: "\u1ECDj\u1ECD\u0301 ISO",
    time: "\xE0k\xF3k\xF2 ISO",
    duration: "\xE0k\xF3k\xF2 t\xF3 p\xE9 ISO",
    ipv4: "\xE0d\xEDr\u1EB9\u0301s\xEC IPv4",
    ipv6: "\xE0d\xEDr\u1EB9\u0301s\xEC IPv6",
    cidrv4: "\xE0gb\xE8gb\xE8 IPv4",
    cidrv6: "\xE0gb\xE8gb\xE8 IPv6",
    base64: "\u1ECD\u0300r\u1ECD\u0300 t\xED a k\u1ECD\u0301 n\xED base64",
    base64url: "\u1ECD\u0300r\u1ECD\u0300 base64url",
    json_string: "\u1ECD\u0300r\u1ECD\u0300 JSON",
    e164: "n\u1ECD\u0301mb\xE0 E.164",
    jwt: "JWT",
    template_literal: "\u1EB9\u0300r\u1ECD \xECb\xE1w\u1ECDl\xE9"
  };
  const TypeDictionary = {
    nan: "NaN",
    number: "n\u1ECD\u0301mb\xE0",
    array: "akop\u1ECD"
  };
  return (issue2) => {
    switch (issue2.code) {
      case "invalid_type": {
        const expected = TypeDictionary[issue2.expected] ?? issue2.expected;
        const receivedType = parsedType(issue2.input);
        const received = TypeDictionary[receivedType] ?? receivedType;
        if (/^[A-Z]/.test(issue2.expected)) {
          return `\xCCb\xE1w\u1ECDl\xE9 a\u1E63\xEC\u1E63e: a n\xED l\xE1ti fi instanceof ${issue2.expected}, \xE0m\u1ECD\u0300 a r\xED ${received}`;
        }
        return `\xCCb\xE1w\u1ECDl\xE9 a\u1E63\xEC\u1E63e: a n\xED l\xE1ti fi ${expected}, \xE0m\u1ECD\u0300 a r\xED ${received}`;
      }
      case "invalid_value":
        if (issue2.values.length === 1)
          return `\xCCb\xE1w\u1ECDl\xE9 a\u1E63\xEC\u1E63e: a n\xED l\xE1ti fi ${stringifyPrimitive(issue2.values[0])}`;
        return `\xC0\u1E63\xE0y\xE0n a\u1E63\xEC\u1E63e: yan \u1ECD\u0300kan l\xE1ra ${joinValues(issue2.values, "|")}`;
      case "too_big": {
        const adj = issue2.inclusive ? "<=" : "<";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `T\xF3 p\u1ECD\u0300 j\xF9: a n\xED l\xE1ti j\u1EB9\u0301 p\xE9 ${issue2.origin ?? "iye"} ${sizing.verb} ${adj}${issue2.maximum} ${sizing.unit}`;
        return `T\xF3 p\u1ECD\u0300 j\xF9: a n\xED l\xE1ti j\u1EB9\u0301 ${adj}${issue2.maximum}`;
      }
      case "too_small": {
        const adj = issue2.inclusive ? ">=" : ">";
        const sizing = getSizing(issue2.origin);
        if (sizing)
          return `K\xE9r\xE9 ju: a n\xED l\xE1ti j\u1EB9\u0301 p\xE9 ${issue2.origin} ${sizing.verb} ${adj}${issue2.minimum} ${sizing.unit}`;
        return `K\xE9r\xE9 ju: a n\xED l\xE1ti j\u1EB9\u0301 ${adj}${issue2.minimum}`;
      }
      case "invalid_format": {
        const _issue = issue2;
        if (_issue.format === "starts_with")
          return `\u1ECC\u0300r\u1ECD\u0300 a\u1E63\xEC\u1E63e: gb\u1ECD\u0301d\u1ECD\u0300 b\u1EB9\u0300r\u1EB9\u0300 p\u1EB9\u0300l\xFA "${_issue.prefix}"`;
        if (_issue.format === "ends_with")
          return `\u1ECC\u0300r\u1ECD\u0300 a\u1E63\xEC\u1E63e: gb\u1ECD\u0301d\u1ECD\u0300 par\xED p\u1EB9\u0300l\xFA "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `\u1ECC\u0300r\u1ECD\u0300 a\u1E63\xEC\u1E63e: gb\u1ECD\u0301d\u1ECD\u0300 n\xED "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `\u1ECC\u0300r\u1ECD\u0300 a\u1E63\xEC\u1E63e: gb\u1ECD\u0301d\u1ECD\u0300 b\xE1 \xE0p\u1EB9\u1EB9r\u1EB9 mu ${_issue.pattern}`;
        return `A\u1E63\xEC\u1E63e: ${FormatDictionary[_issue.format] ?? issue2.format}`;
      }
      case "not_multiple_of":
        return `N\u1ECD\u0301mb\xE0 a\u1E63\xEC\u1E63e: gb\u1ECD\u0301d\u1ECD\u0300 j\u1EB9\u0301 \xE8y\xE0 p\xEDp\xEDn ti ${issue2.divisor}`;
      case "unrecognized_keys":
        return `B\u1ECDt\xECn\xEC \xE0\xECm\u1ECD\u0300: ${joinValues(issue2.keys, ", ")}`;
      case "invalid_key":
        return `B\u1ECDt\xECn\xEC a\u1E63\xEC\u1E63e n\xEDn\xFA ${issue2.origin}`;
      case "invalid_union":
        return "\xCCb\xE1w\u1ECDl\xE9 a\u1E63\xEC\u1E63e";
      case "invalid_element":
        return `Iye a\u1E63\xEC\u1E63e n\xEDn\xFA ${issue2.origin}`;
      default:
        return "\xCCb\xE1w\u1ECDl\xE9 a\u1E63\xEC\u1E63e";
    }
  };
};
function yo_default() {
  return {
    localeError: error50()
  };
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/registries.js
var _a2;
var $output = /* @__PURE__ */ Symbol("ZodOutput");
var $input = /* @__PURE__ */ Symbol("ZodInput");
var $ZodRegistry = class {
  constructor() {
    this._map = /* @__PURE__ */ new WeakMap();
    this._idmap = /* @__PURE__ */ new Map();
  }
  add(schema, ..._meta) {
    const meta3 = _meta[0];
    this._map.set(schema, meta3);
    if (meta3 && typeof meta3 === "object" && "id" in meta3) {
      this._idmap.set(meta3.id, schema);
    }
    return this;
  }
  clear() {
    this._map = /* @__PURE__ */ new WeakMap();
    this._idmap = /* @__PURE__ */ new Map();
    return this;
  }
  remove(schema) {
    const meta3 = this._map.get(schema);
    if (meta3 && typeof meta3 === "object" && "id" in meta3) {
      this._idmap.delete(meta3.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : void 0;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
};
function registry() {
  return new $ZodRegistry();
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/api.js
// @__NO_SIDE_EFFECTS__
function _string(Class2, params) {
  return new Class2({
    type: "string",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _coercedString(Class2, params) {
  return new Class2({
    type: "string",
    coerce: true,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _email(Class2, params) {
  return new Class2({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _guid(Class2, params) {
  return new Class2({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uuid(Class2, params) {
  return new Class2({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uuidv4(Class2, params) {
  return new Class2({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uuidv6(Class2, params) {
  return new Class2({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uuidv7(Class2, params) {
  return new Class2({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _url(Class2, params) {
  return new Class2({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _emoji2(Class2, params) {
  return new Class2({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _nanoid(Class2, params) {
  return new Class2({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _cuid(Class2, params) {
  return new Class2({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _cuid2(Class2, params) {
  return new Class2({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _ulid(Class2, params) {
  return new Class2({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _xid(Class2, params) {
  return new Class2({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _ksuid(Class2, params) {
  return new Class2({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _ipv4(Class2, params) {
  return new Class2({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _ipv6(Class2, params) {
  return new Class2({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _mac(Class2, params) {
  return new Class2({
    type: "string",
    format: "mac",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _cidrv4(Class2, params) {
  return new Class2({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _cidrv6(Class2, params) {
  return new Class2({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _base64(Class2, params) {
  return new Class2({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _base64url(Class2, params) {
  return new Class2({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _e164(Class2, params) {
  return new Class2({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _jwt(Class2, params) {
  return new Class2({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
var TimePrecision = {
  Any: null,
  Minute: -1,
  Second: 0,
  Millisecond: 3,
  Microsecond: 6
};
// @__NO_SIDE_EFFECTS__
function _isoDateTime(Class2, params) {
  return new Class2({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _isoDate(Class2, params) {
  return new Class2({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _isoTime(Class2, params) {
  return new Class2({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _isoDuration(Class2, params) {
  return new Class2({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _number(Class2, params) {
  return new Class2({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _coercedNumber(Class2, params) {
  return new Class2({
    type: "number",
    coerce: true,
    checks: [],
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _int(Class2, params) {
  return new Class2({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _float32(Class2, params) {
  return new Class2({
    type: "number",
    check: "number_format",
    abort: false,
    format: "float32",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _float64(Class2, params) {
  return new Class2({
    type: "number",
    check: "number_format",
    abort: false,
    format: "float64",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _int32(Class2, params) {
  return new Class2({
    type: "number",
    check: "number_format",
    abort: false,
    format: "int32",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uint32(Class2, params) {
  return new Class2({
    type: "number",
    check: "number_format",
    abort: false,
    format: "uint32",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _boolean(Class2, params) {
  return new Class2({
    type: "boolean",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _coercedBoolean(Class2, params) {
  return new Class2({
    type: "boolean",
    coerce: true,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _bigint(Class2, params) {
  return new Class2({
    type: "bigint",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _coercedBigint(Class2, params) {
  return new Class2({
    type: "bigint",
    coerce: true,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _int64(Class2, params) {
  return new Class2({
    type: "bigint",
    check: "bigint_format",
    abort: false,
    format: "int64",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uint64(Class2, params) {
  return new Class2({
    type: "bigint",
    check: "bigint_format",
    abort: false,
    format: "uint64",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _symbol(Class2, params) {
  return new Class2({
    type: "symbol",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _undefined2(Class2, params) {
  return new Class2({
    type: "undefined",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _null2(Class2, params) {
  return new Class2({
    type: "null",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _any(Class2) {
  return new Class2({
    type: "any"
  });
}
// @__NO_SIDE_EFFECTS__
function _unknown(Class2) {
  return new Class2({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function _never(Class2, params) {
  return new Class2({
    type: "never",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _void(Class2, params) {
  return new Class2({
    type: "void",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _date(Class2, params) {
  return new Class2({
    type: "date",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _coercedDate(Class2, params) {
  return new Class2({
    type: "date",
    coerce: true,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _nan(Class2, params) {
  return new Class2({
    type: "nan",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
// @__NO_SIDE_EFFECTS__
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
// @__NO_SIDE_EFFECTS__
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
// @__NO_SIDE_EFFECTS__
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
// @__NO_SIDE_EFFECTS__
function _positive(params) {
  return /* @__PURE__ */ _gt(0, params);
}
// @__NO_SIDE_EFFECTS__
function _negative(params) {
  return /* @__PURE__ */ _lt(0, params);
}
// @__NO_SIDE_EFFECTS__
function _nonpositive(params) {
  return /* @__PURE__ */ _lte(0, params);
}
// @__NO_SIDE_EFFECTS__
function _nonnegative(params) {
  return /* @__PURE__ */ _gte(0, params);
}
// @__NO_SIDE_EFFECTS__
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
// @__NO_SIDE_EFFECTS__
function _maxSize(maximum, params) {
  return new $ZodCheckMaxSize({
    check: "max_size",
    ...normalizeParams(params),
    maximum
  });
}
// @__NO_SIDE_EFFECTS__
function _minSize(minimum, params) {
  return new $ZodCheckMinSize({
    check: "min_size",
    ...normalizeParams(params),
    minimum
  });
}
// @__NO_SIDE_EFFECTS__
function _size(size, params) {
  return new $ZodCheckSizeEquals({
    check: "size_equals",
    ...normalizeParams(params),
    size
  });
}
// @__NO_SIDE_EFFECTS__
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
// @__NO_SIDE_EFFECTS__
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
// @__NO_SIDE_EFFECTS__
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
// @__NO_SIDE_EFFECTS__
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
// @__NO_SIDE_EFFECTS__
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
// @__NO_SIDE_EFFECTS__
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
// @__NO_SIDE_EFFECTS__
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
// @__NO_SIDE_EFFECTS__
function _property(property, schema, params) {
  return new $ZodCheckProperty({
    check: "property",
    property,
    schema,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _mime(types, params) {
  return new $ZodCheckMimeType({
    check: "mime_type",
    mime: types,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
// @__NO_SIDE_EFFECTS__
function _normalize(form) {
  return /* @__PURE__ */ _overwrite((input) => input.normalize(form));
}
// @__NO_SIDE_EFFECTS__
function _trim() {
  return /* @__PURE__ */ _overwrite((input) => input.trim());
}
// @__NO_SIDE_EFFECTS__
function _toLowerCase() {
  return /* @__PURE__ */ _overwrite((input) => input.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function _toUpperCase() {
  return /* @__PURE__ */ _overwrite((input) => input.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function _slugify() {
  return /* @__PURE__ */ _overwrite((input) => slugify(input));
}
// @__NO_SIDE_EFFECTS__
function _array(Class2, element, params) {
  return new Class2({
    type: "array",
    element,
    // get element() {
    //   return element;
    // },
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _union(Class2, options, params) {
  return new Class2({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
function _xor(Class2, options, params) {
  return new Class2({
    type: "union",
    options,
    inclusive: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _discriminatedUnion(Class2, discriminator, options, params) {
  return new Class2({
    type: "union",
    options,
    discriminator,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _intersection(Class2, left, right) {
  return new Class2({
    type: "intersection",
    left,
    right
  });
}
// @__NO_SIDE_EFFECTS__
function _tuple(Class2, items, _paramsOrRest, _params) {
  const hasRest = _paramsOrRest instanceof $ZodType;
  const params = hasRest ? _params : _paramsOrRest;
  const rest = hasRest ? _paramsOrRest : null;
  return new Class2({
    type: "tuple",
    items,
    rest,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _record(Class2, keyType, valueType, params) {
  return new Class2({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _map(Class2, keyType, valueType, params) {
  return new Class2({
    type: "map",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _set(Class2, valueType, params) {
  return new Class2({
    type: "set",
    valueType,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _enum(Class2, values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new Class2({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _nativeEnum(Class2, entries, params) {
  return new Class2({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _literal(Class2, value, params) {
  return new Class2({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _file(Class2, params) {
  return new Class2({
    type: "file",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _transform(Class2, fn) {
  return new Class2({
    type: "transform",
    transform: fn
  });
}
// @__NO_SIDE_EFFECTS__
function _optional(Class2, innerType) {
  return new Class2({
    type: "optional",
    innerType
  });
}
// @__NO_SIDE_EFFECTS__
function _nullable(Class2, innerType) {
  return new Class2({
    type: "nullable",
    innerType
  });
}
// @__NO_SIDE_EFFECTS__
function _default(Class2, innerType, defaultValue) {
  return new Class2({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
// @__NO_SIDE_EFFECTS__
function _nonoptional(Class2, innerType, params) {
  return new Class2({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _success(Class2, innerType) {
  return new Class2({
    type: "success",
    innerType
  });
}
// @__NO_SIDE_EFFECTS__
function _catch(Class2, innerType, catchValue) {
  return new Class2({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
// @__NO_SIDE_EFFECTS__
function _pipe(Class2, in_, out) {
  return new Class2({
    type: "pipe",
    in: in_,
    out
  });
}
// @__NO_SIDE_EFFECTS__
function _readonly(Class2, innerType) {
  return new Class2({
    type: "readonly",
    innerType
  });
}
// @__NO_SIDE_EFFECTS__
function _templateLiteral(Class2, parts, params) {
  return new Class2({
    type: "template_literal",
    parts,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _lazy(Class2, getter) {
  return new Class2({
    type: "lazy",
    getter
  });
}
// @__NO_SIDE_EFFECTS__
function _promise(Class2, innerType) {
  return new Class2({
    type: "promise",
    innerType
  });
}
// @__NO_SIDE_EFFECTS__
function _custom(Class2, fn, _params) {
  const norm = normalizeParams(_params);
  norm.abort ?? (norm.abort = true);
  const schema = new Class2({
    type: "custom",
    check: "custom",
    fn,
    ...norm
  });
  return schema;
}
// @__NO_SIDE_EFFECTS__
function _refine(Class2, fn, _params) {
  const schema = new Class2({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
// @__NO_SIDE_EFFECTS__
function _superRefine(fn, params) {
  const ch = /* @__PURE__ */ _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
// @__NO_SIDE_EFFECTS__
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// @__NO_SIDE_EFFECTS__
function describe(description) {
  const ch = new $ZodCheck({ check: "describe" });
  ch._zod.onattach = [
    (inst) => {
      const existing = globalRegistry.get(inst) ?? {};
      globalRegistry.add(inst, { ...existing, description });
    }
  ];
  ch._zod.check = () => {
  };
  return ch;
}
// @__NO_SIDE_EFFECTS__
function meta(metadata) {
  const ch = new $ZodCheck({ check: "meta" });
  ch._zod.onattach = [
    (inst) => {
      const existing = globalRegistry.get(inst) ?? {};
      globalRegistry.add(inst, { ...existing, ...metadata });
    }
  ];
  ch._zod.check = () => {
  };
  return ch;
}
// @__NO_SIDE_EFFECTS__
function _stringbool(Classes, _params) {
  const params = normalizeParams(_params);
  let truthyArray = params.truthy ?? ["true", "1", "yes", "on", "y", "enabled"];
  let falsyArray = params.falsy ?? ["false", "0", "no", "off", "n", "disabled"];
  if (params.case !== "sensitive") {
    truthyArray = truthyArray.map((v) => typeof v === "string" ? v.toLowerCase() : v);
    falsyArray = falsyArray.map((v) => typeof v === "string" ? v.toLowerCase() : v);
  }
  const truthySet = new Set(truthyArray);
  const falsySet = new Set(falsyArray);
  const _Codec = Classes.Codec ?? $ZodCodec;
  const _Boolean = Classes.Boolean ?? $ZodBoolean;
  const _String = Classes.String ?? $ZodString;
  const stringSchema = new _String({ type: "string", error: params.error });
  const booleanSchema = new _Boolean({ type: "boolean", error: params.error });
  const codec2 = new _Codec({
    type: "pipe",
    in: stringSchema,
    out: booleanSchema,
    transform: ((input, payload) => {
      let data = input;
      if (params.case !== "sensitive")
        data = data.toLowerCase();
      if (truthySet.has(data)) {
        return true;
      } else if (falsySet.has(data)) {
        return false;
      } else {
        payload.issues.push({
          code: "invalid_value",
          expected: "stringbool",
          values: [...truthySet, ...falsySet],
          input: payload.value,
          inst: codec2,
          continue: false
        });
        return {};
      }
    }),
    reverseTransform: ((input, _payload) => {
      if (input === true) {
        return truthyArray[0] || "true";
      } else {
        return falsyArray[0] || "false";
      }
    }),
    error: params.error
  });
  return codec2;
}
// @__NO_SIDE_EFFECTS__
function _stringFormat(Class2, format, fnOrRegex, _params = {}) {
  const params = normalizeParams(_params);
  const def = {
    ...normalizeParams(_params),
    check: "string_format",
    type: "string",
    format,
    fn: typeof fnOrRegex === "function" ? fnOrRegex : (val) => fnOrRegex.test(val),
    ...params
  };
  if (fnOrRegex instanceof RegExp) {
    def.pattern = fnOrRegex;
  }
  const inst = new Class2(def);
  return inst;
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {
    }),
    io: params?.io ?? "output",
    counter: 0,
    seen: /* @__PURE__ */ new Map(),
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    external: params?.external ?? void 0
  };
}
function process(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a3;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: void 0, path: _params.path };
  ctx.seen.set(schema, result);
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      process(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta3 = ctx.metadataRegistry.get(schema);
  if (meta3)
    Object.assign(result.schema, meta3);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a3 = result.schema).default ?? (_a3.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const idToSchema = /* @__PURE__ */ new Map();
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id2) => id2);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
    }
    if (entry[1] === root) {
      return { ref: "#" };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + defId };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema2 = seen.schema;
    for (const key in schema2) {
      delete schema2[key];
    }
    schema2.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
        continue;
      }
    }
  }
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema2 = seen.def ?? seen.schema;
    const _cached = { ...schema2 };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema2.allOf = schema2.allOf ?? [];
        schema2.allOf.push(refSchema);
      } else {
        Object.assign(schema2, refSchema);
      }
      Object.assign(schema2, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema2) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema2[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema2) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema2[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema2[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema2.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema2) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema2[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema2[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema2,
      path: seen.path ?? []
    });
  };
  for (const entry of [...ctx.seen.entries()].reverse()) {
    flattenRef(entry[0]);
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {
  } else {
  }
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  Object.assign(result, root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== void 0 && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (seen.def && seen.defId) {
      if (seen.def.id === seen.defId)
        delete seen.def.id;
      defs[seen.defId] = seen.def;
    }
  }
  if (ctx.external) {
  } else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
};
var stringProcessor = (schema, ctx, _json, _params) => {
  const json2 = _json;
  json2.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
  if (typeof minimum === "number")
    json2.minLength = minimum;
  if (typeof maximum === "number")
    json2.maxLength = maximum;
  if (format) {
    json2.format = formatMap[format] ?? format;
    if (json2.format === "")
      delete json2.format;
    if (format === "time") {
      delete json2.format;
    }
  }
  if (contentEncoding)
    json2.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const regexes = [...patterns];
    if (regexes.length === 1)
      json2.pattern = regexes[0].source;
    else if (regexes.length > 1) {
      json2.allOf = [
        ...regexes.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, _params) => {
  const json2 = _json;
  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
  if (typeof format === "string" && format.includes("int"))
    json2.type = "integer";
  else
    json2.type = "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json2.minimum = exclusiveMinimum;
      json2.exclusiveMinimum = true;
    } else {
      json2.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json2.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json2.maximum = exclusiveMaximum;
      json2.exclusiveMaximum = true;
    } else {
      json2.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json2.maximum = maximum;
  }
  if (typeof multipleOf === "number")
    json2.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json2, _params) => {
  json2.type = "boolean";
};
var bigintProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("BigInt cannot be represented in JSON Schema");
  }
};
var symbolProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Symbols cannot be represented in JSON Schema");
  }
};
var nullProcessor = (_schema, ctx, json2, _params) => {
  if (ctx.target === "openapi-3.0") {
    json2.type = "string";
    json2.nullable = true;
    json2.enum = [null];
  } else {
    json2.type = "null";
  }
};
var undefinedProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Undefined cannot be represented in JSON Schema");
  }
};
var voidProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Void cannot be represented in JSON Schema");
  }
};
var neverProcessor = (_schema, _ctx, json2, _params) => {
  json2.not = {};
};
var anyProcessor = (_schema, _ctx, _json, _params) => {
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {
};
var dateProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Date cannot be represented in JSON Schema");
  }
};
var enumProcessor = (schema, _ctx, json2, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.every((v) => typeof v === "number"))
    json2.type = "number";
  if (values.every((v) => typeof v === "string"))
    json2.type = "string";
  json2.enum = values;
};
var literalProcessor = (schema, ctx, json2, _params) => {
  const def = schema._zod.def;
  const vals = [];
  for (const val of def.values) {
    if (val === void 0) {
      if (ctx.unrepresentable === "throw") {
        throw new Error("Literal `undefined` cannot be represented in JSON Schema");
      } else {
      }
    } else if (typeof val === "bigint") {
      if (ctx.unrepresentable === "throw") {
        throw new Error("BigInt literals cannot be represented in JSON Schema");
      } else {
        vals.push(Number(val));
      }
    } else {
      vals.push(val);
    }
  }
  if (vals.length === 0) {
  } else if (vals.length === 1) {
    const val = vals[0];
    json2.type = val === null ? "null" : typeof val;
    if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") {
      json2.enum = [val];
    } else {
      json2.const = val;
    }
  } else {
    if (vals.every((v) => typeof v === "number"))
      json2.type = "number";
    if (vals.every((v) => typeof v === "string"))
      json2.type = "string";
    if (vals.every((v) => typeof v === "boolean"))
      json2.type = "boolean";
    if (vals.every((v) => v === null))
      json2.type = "null";
    json2.enum = vals;
  }
};
var nanProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("NaN cannot be represented in JSON Schema");
  }
};
var templateLiteralProcessor = (schema, _ctx, json2, _params) => {
  const _json = json2;
  const pattern = schema._zod.pattern;
  if (!pattern)
    throw new Error("Pattern not found in template literal");
  _json.type = "string";
  _json.pattern = pattern.source;
};
var fileProcessor = (schema, _ctx, json2, _params) => {
  const _json = json2;
  const file2 = {
    type: "string",
    format: "binary",
    contentEncoding: "binary"
  };
  const { minimum, maximum, mime } = schema._zod.bag;
  if (minimum !== void 0)
    file2.minLength = minimum;
  if (maximum !== void 0)
    file2.maxLength = maximum;
  if (mime) {
    if (mime.length === 1) {
      file2.contentMediaType = mime[0];
      Object.assign(_json, file2);
    } else {
      Object.assign(_json, file2);
      _json.anyOf = mime.map((m) => ({ contentMediaType: m }));
    }
  } else {
    Object.assign(_json, file2);
  }
};
var successProcessor = (_schema, _ctx, json2, _params) => {
  json2.type = "boolean";
};
var customProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Custom types cannot be represented in JSON Schema");
  }
};
var functionProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Function types cannot be represented in JSON Schema");
  }
};
var transformProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Transforms cannot be represented in JSON Schema");
  }
};
var mapProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Map cannot be represented in JSON Schema");
  }
};
var setProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Set cannot be represented in JSON Schema");
  }
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json2 = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json2.minItems = minimum;
  if (typeof maximum === "number")
    json2.maxItems = maximum;
  json2.type = "array";
  json2.items = process(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
var objectProcessor = (schema, ctx, _json, params) => {
  const json2 = _json;
  const def = schema._zod.def;
  json2.type = "object";
  json2.properties = {};
  const shape = def.shape;
  for (const key in shape) {
    json2.properties[key] = process(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    });
  }
  const allKeys = new Set(Object.keys(shape));
  const requiredKeys = new Set([...allKeys].filter((key) => {
    const v = def.shape[key]._zod;
    if (ctx.io === "input") {
      return v.optin === void 0;
    } else {
      return v.optout === void 0;
    }
  }));
  if (requiredKeys.size > 0) {
    json2.required = Array.from(requiredKeys);
  }
  if (def.catchall?._zod.def.type === "never") {
    json2.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json2.additionalProperties = false;
  } else if (def.catchall) {
    json2.additionalProperties = process(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json2, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => process(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json2.oneOf = options;
  } else {
    json2.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json2, params) => {
  const def = schema._zod.def;
  const a = process(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = process(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json2.allOf = allOf;
};
var tupleProcessor = (schema, ctx, _json, params) => {
  const json2 = _json;
  const def = schema._zod.def;
  json2.type = "array";
  const prefixPath = ctx.target === "draft-2020-12" ? "prefixItems" : "items";
  const restPath = ctx.target === "draft-2020-12" ? "items" : ctx.target === "openapi-3.0" ? "items" : "additionalItems";
  const prefixItems = def.items.map((x, i) => process(x, ctx, {
    ...params,
    path: [...params.path, prefixPath, i]
  }));
  const rest = def.rest ? process(def.rest, ctx, {
    ...params,
    path: [...params.path, restPath, ...ctx.target === "openapi-3.0" ? [def.items.length] : []]
  }) : null;
  if (ctx.target === "draft-2020-12") {
    json2.prefixItems = prefixItems;
    if (rest) {
      json2.items = rest;
    }
  } else if (ctx.target === "openapi-3.0") {
    json2.items = {
      anyOf: prefixItems
    };
    if (rest) {
      json2.items.anyOf.push(rest);
    }
    json2.minItems = prefixItems.length;
    if (!rest) {
      json2.maxItems = prefixItems.length;
    }
  } else {
    json2.items = prefixItems;
    if (rest) {
      json2.additionalItems = rest;
    }
  }
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json2.minItems = minimum;
  if (typeof maximum === "number")
    json2.maxItems = maximum;
};
var recordProcessor = (schema, ctx, _json, params) => {
  const json2 = _json;
  const def = schema._zod.def;
  json2.type = "object";
  const keyType = def.keyType;
  const keyBag = keyType._zod.bag;
  const patterns = keyBag?.patterns;
  if (def.mode === "loose" && patterns && patterns.size > 0) {
    const valueSchema = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "patternProperties", "*"]
    });
    json2.patternProperties = {};
    for (const pattern of patterns) {
      json2.patternProperties[pattern.source] = valueSchema;
    }
  } else {
    if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
      json2.propertyNames = process(def.keyType, ctx, {
        ...params,
        path: [...params.path, "propertyNames"]
      });
    }
    json2.additionalProperties = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
  const keyValues = keyType._zod.values;
  if (keyValues) {
    const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
    if (validKeyValues.length > 0) {
      json2.required = validKeyValues;
    }
  }
};
var nullableProcessor = (schema, ctx, json2, params) => {
  const def = schema._zod.def;
  const inner = process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json2.nullable = true;
  } else {
    json2.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json2, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json2.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json2, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io === "input")
    json2._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json2, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(void 0);
  } catch {
    throw new Error("Dynamic catch values are not supported in JSON Schema");
  }
  json2.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json2, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json2.readOnly = true;
};
var promiseProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var lazyProcessor = (schema, ctx, _json, params) => {
  const innerType = schema._zod.innerType;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var allProcessors = {
  string: stringProcessor,
  number: numberProcessor,
  boolean: booleanProcessor,
  bigint: bigintProcessor,
  symbol: symbolProcessor,
  null: nullProcessor,
  undefined: undefinedProcessor,
  void: voidProcessor,
  never: neverProcessor,
  any: anyProcessor,
  unknown: unknownProcessor,
  date: dateProcessor,
  enum: enumProcessor,
  literal: literalProcessor,
  nan: nanProcessor,
  template_literal: templateLiteralProcessor,
  file: fileProcessor,
  success: successProcessor,
  custom: customProcessor,
  function: functionProcessor,
  transform: transformProcessor,
  map: mapProcessor,
  set: setProcessor,
  array: arrayProcessor,
  object: objectProcessor,
  union: unionProcessor,
  intersection: intersectionProcessor,
  tuple: tupleProcessor,
  record: recordProcessor,
  nullable: nullableProcessor,
  nonoptional: nonoptionalProcessor,
  default: defaultProcessor,
  prefault: prefaultProcessor,
  catch: catchProcessor,
  pipe: pipeProcessor,
  readonly: readonlyProcessor,
  promise: promiseProcessor,
  optional: optionalProcessor,
  lazy: lazyProcessor
};
function toJSONSchema(input, params) {
  if ("_idmap" in input) {
    const registry2 = input;
    const ctx2 = initializeContext({ ...params, processors: allProcessors });
    const defs = {};
    for (const entry of registry2._idmap.entries()) {
      const [_, schema] = entry;
      process(schema, ctx2);
    }
    const schemas = {};
    const external = {
      registry: registry2,
      uri: params?.uri,
      defs
    };
    ctx2.external = external;
    for (const entry of registry2._idmap.entries()) {
      const [key, schema] = entry;
      extractDefs(ctx2, schema);
      schemas[key] = finalize(ctx2, schema);
    }
    if (Object.keys(defs).length > 0) {
      const defsSegment = ctx2.target === "draft-2020-12" ? "$defs" : "definitions";
      schemas.__shared = {
        [defsSegment]: defs
      };
    }
    return { schemas };
  }
  const ctx = initializeContext({ ...params, processors: allProcessors });
  process(input, ctx);
  extractDefs(ctx, input);
  return finalize(ctx, input);
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/json-schema-generator.js
var JSONSchemaGenerator = class {
  /** @deprecated Access via ctx instead */
  get metadataRegistry() {
    return this.ctx.metadataRegistry;
  }
  /** @deprecated Access via ctx instead */
  get target() {
    return this.ctx.target;
  }
  /** @deprecated Access via ctx instead */
  get unrepresentable() {
    return this.ctx.unrepresentable;
  }
  /** @deprecated Access via ctx instead */
  get override() {
    return this.ctx.override;
  }
  /** @deprecated Access via ctx instead */
  get io() {
    return this.ctx.io;
  }
  /** @deprecated Access via ctx instead */
  get counter() {
    return this.ctx.counter;
  }
  set counter(value) {
    this.ctx.counter = value;
  }
  /** @deprecated Access via ctx instead */
  get seen() {
    return this.ctx.seen;
  }
  constructor(params) {
    let normalizedTarget = params?.target ?? "draft-2020-12";
    if (normalizedTarget === "draft-4")
      normalizedTarget = "draft-04";
    if (normalizedTarget === "draft-7")
      normalizedTarget = "draft-07";
    this.ctx = initializeContext({
      processors: allProcessors,
      target: normalizedTarget,
      ...params?.metadata && { metadata: params.metadata },
      ...params?.unrepresentable && { unrepresentable: params.unrepresentable },
      ...params?.override && { override: params.override },
      ...params?.io && { io: params.io }
    });
  }
  /**
   * Process a schema to prepare it for JSON Schema generation.
   * This must be called before emit().
   */
  process(schema, _params = { path: [], schemaPath: [] }) {
    return process(schema, this.ctx, _params);
  }
  /**
   * Emit the final JSON Schema after processing.
   * Must call process() first.
   */
  emit(schema, _params) {
    if (_params) {
      if (_params.cycles)
        this.ctx.cycles = _params.cycles;
      if (_params.reused)
        this.ctx.reused = _params.reused;
      if (_params.external)
        this.ctx.external = _params.external;
    }
    extractDefs(this.ctx, schema);
    const result = finalize(this.ctx, schema);
    const { "~standard": _, ...plainResult } = result;
    return plainResult;
  }
};

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/json-schema.js
var json_schema_exports = {};

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/schemas.js
var schemas_exports2 = {};
__export(schemas_exports2, {
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBase64: () => ZodBase64,
  ZodBase64URL: () => ZodBase64URL,
  ZodBigInt: () => ZodBigInt,
  ZodBigIntFormat: () => ZodBigIntFormat,
  ZodBoolean: () => ZodBoolean,
  ZodCIDRv4: () => ZodCIDRv4,
  ZodCIDRv6: () => ZodCIDRv6,
  ZodCUID: () => ZodCUID,
  ZodCUID2: () => ZodCUID2,
  ZodCatch: () => ZodCatch,
  ZodCodec: () => ZodCodec,
  ZodCustom: () => ZodCustom,
  ZodCustomStringFormat: () => ZodCustomStringFormat,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodE164: () => ZodE164,
  ZodEmail: () => ZodEmail,
  ZodEmoji: () => ZodEmoji,
  ZodEnum: () => ZodEnum,
  ZodExactOptional: () => ZodExactOptional,
  ZodFile: () => ZodFile,
  ZodFunction: () => ZodFunction,
  ZodGUID: () => ZodGUID,
  ZodIPv4: () => ZodIPv4,
  ZodIPv6: () => ZodIPv6,
  ZodIntersection: () => ZodIntersection,
  ZodJWT: () => ZodJWT,
  ZodKSUID: () => ZodKSUID,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMAC: () => ZodMAC,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNanoID: () => ZodNanoID,
  ZodNever: () => ZodNever,
  ZodNonOptional: () => ZodNonOptional,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodNumberFormat: () => ZodNumberFormat,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodPipe: () => ZodPipe,
  ZodPrefault: () => ZodPrefault,
  ZodPreprocess: () => ZodPreprocess,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRecord: () => ZodRecord,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodStringFormat: () => ZodStringFormat,
  ZodSuccess: () => ZodSuccess,
  ZodSymbol: () => ZodSymbol,
  ZodTemplateLiteral: () => ZodTemplateLiteral,
  ZodTransform: () => ZodTransform,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodULID: () => ZodULID,
  ZodURL: () => ZodURL,
  ZodUUID: () => ZodUUID,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  ZodXID: () => ZodXID,
  ZodXor: () => ZodXor,
  _ZodString: () => _ZodString,
  _default: () => _default2,
  _function: () => _function,
  any: () => any,
  array: () => array,
  base64: () => base642,
  base64url: () => base64url2,
  bigint: () => bigint2,
  boolean: () => boolean2,
  catch: () => _catch2,
  check: () => check,
  cidrv4: () => cidrv42,
  cidrv6: () => cidrv62,
  codec: () => codec,
  cuid: () => cuid3,
  cuid2: () => cuid22,
  custom: () => custom,
  date: () => date3,
  describe: () => describe2,
  discriminatedUnion: () => discriminatedUnion,
  e164: () => e1642,
  email: () => email2,
  emoji: () => emoji2,
  enum: () => _enum2,
  exactOptional: () => exactOptional,
  file: () => file,
  float32: () => float32,
  float64: () => float64,
  function: () => _function,
  guid: () => guid2,
  hash: () => hash,
  hex: () => hex2,
  hostname: () => hostname2,
  httpUrl: () => httpUrl,
  instanceof: () => _instanceof,
  int: () => int,
  int32: () => int32,
  int64: () => int64,
  intersection: () => intersection,
  invertCodec: () => invertCodec,
  ipv4: () => ipv42,
  ipv6: () => ipv62,
  json: () => json,
  jwt: () => jwt,
  keyof: () => keyof,
  ksuid: () => ksuid2,
  lazy: () => lazy,
  literal: () => literal,
  looseObject: () => looseObject,
  looseRecord: () => looseRecord,
  mac: () => mac2,
  map: () => map,
  meta: () => meta2,
  nan: () => nan,
  nanoid: () => nanoid2,
  nativeEnum: () => nativeEnum,
  never: () => never,
  nonoptional: () => nonoptional,
  null: () => _null3,
  nullable: () => nullable,
  nullish: () => nullish2,
  number: () => number2,
  object: () => object,
  optional: () => optional,
  partialRecord: () => partialRecord,
  pipe: () => pipe,
  prefault: () => prefault,
  preprocess: () => preprocess,
  promise: () => promise,
  readonly: () => readonly,
  record: () => record,
  refine: () => refine,
  set: () => set,
  strictObject: () => strictObject,
  string: () => string2,
  stringFormat: () => stringFormat,
  stringbool: () => stringbool,
  success: () => success,
  superRefine: () => superRefine,
  symbol: () => symbol,
  templateLiteral: () => templateLiteral,
  transform: () => transform,
  tuple: () => tuple,
  uint32: () => uint32,
  uint64: () => uint64,
  ulid: () => ulid2,
  undefined: () => _undefined3,
  union: () => union,
  unknown: () => unknown,
  url: () => url,
  uuid: () => uuid2,
  uuidv4: () => uuidv4,
  uuidv6: () => uuidv6,
  uuidv7: () => uuidv7,
  void: () => _void2,
  xid: () => xid2,
  xor: () => xor
});

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/checks.js
var checks_exports2 = {};
__export(checks_exports2, {
  endsWith: () => _endsWith,
  gt: () => _gt,
  gte: () => _gte,
  includes: () => _includes,
  length: () => _length,
  lowercase: () => _lowercase,
  lt: () => _lt,
  lte: () => _lte,
  maxLength: () => _maxLength,
  maxSize: () => _maxSize,
  mime: () => _mime,
  minLength: () => _minLength,
  minSize: () => _minSize,
  multipleOf: () => _multipleOf,
  negative: () => _negative,
  nonnegative: () => _nonnegative,
  nonpositive: () => _nonpositive,
  normalize: () => _normalize,
  overwrite: () => _overwrite,
  positive: () => _positive,
  property: () => _property,
  regex: () => _regex,
  size: () => _size,
  slugify: () => _slugify,
  startsWith: () => _startsWith,
  toLowerCase: () => _toLowerCase,
  toUpperCase: () => _toUpperCase,
  trim: () => _trim,
  uppercase: () => _uppercase
});

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/iso.js
var iso_exports = {};
__export(iso_exports, {
  ZodISODate: () => ZodISODate,
  ZodISODateTime: () => ZodISODateTime,
  ZodISODuration: () => ZodISODuration,
  ZodISOTime: () => ZodISOTime,
  date: () => date2,
  datetime: () => datetime2,
  duration: () => duration2,
  time: () => time2
});
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
      // enumerable: false,
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
      // enumerable: false,
    },
    addIssue: {
      value: (issue2) => {
        inst.issues.push(issue2);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
      // enumerable: false,
    },
    addIssues: {
      value: (issues2) => {
        inst.issues.push(...issues2);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
      // enumerable: false,
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
      // enumerable: false,
    }
  });
};
var ZodError = /* @__PURE__ */ $constructor("ZodError", initializer2);
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, {
  Parent: Error
});

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/parse.js
var parse2 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode2 = /* @__PURE__ */ _encode(ZodRealError);
var decode2 = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync2 = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync2 = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode2 = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode2 = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync2 = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync2 = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap();
function _installLazyMethods(inst, group, methods) {
  const proto = Object.getPrototypeOf(inst);
  let installed = _installedGroups.get(proto);
  if (!installed) {
    installed = /* @__PURE__ */ new Set();
    _installedGroups.set(proto, installed);
  }
  if (installed.has(group))
    return;
  installed.add(group);
  for (const key in methods) {
    const fn = methods[key];
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const bound = fn.bind(this);
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: bound
        });
        return bound;
      },
      set(v) {
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: v
        });
      }
    });
  }
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  Object.assign(inst["~standard"], {
    jsonSchema: {
      input: createStandardJSONSchemaMethod(inst, "input"),
      output: createStandardJSONSchemaMethod(inst, "output")
    }
  });
  inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
  inst.def = def;
  inst.type = def.type;
  Object.defineProperty(inst, "_def", { value: def });
  inst.parse = (data, params) => parse2(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse2(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.encode = (data, params) => encode2(inst, data, params);
  inst.decode = (data, params) => decode2(inst, data, params);
  inst.encodeAsync = async (data, params) => encodeAsync2(inst, data, params);
  inst.decodeAsync = async (data, params) => decodeAsync2(inst, data, params);
  inst.safeEncode = (data, params) => safeEncode2(inst, data, params);
  inst.safeDecode = (data, params) => safeDecode2(inst, data, params);
  inst.safeEncodeAsync = async (data, params) => safeEncodeAsync2(inst, data, params);
  inst.safeDecodeAsync = async (data, params) => safeDecodeAsync2(inst, data, params);
  _installLazyMethods(inst, "ZodType", {
    check(...chks) {
      const def2 = this.def;
      return this.clone(util_exports.mergeDefs(def2, {
        checks: [
          ...def2.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def2, params) {
      return clone(this, def2, params);
    },
    brand() {
      return this;
    },
    register(reg, meta3) {
      reg.add(this, meta3);
      return this;
    },
    refine(check2, params) {
      return this.check(refine(check2, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(_overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default2(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch2(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(void 0).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn) {
      return fn(this);
    }
  });
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => stringProcessor(inst, ctx, json2, params);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  _installLazyMethods(inst, "_ZodString", {
    regex(...args) {
      return this.check(_regex(...args));
    },
    includes(...args) {
      return this.check(_includes(...args));
    },
    startsWith(...args) {
      return this.check(_startsWith(...args));
    },
    endsWith(...args) {
      return this.check(_endsWith(...args));
    },
    min(...args) {
      return this.check(_minLength(...args));
    },
    max(...args) {
      return this.check(_maxLength(...args));
    },
    length(...args) {
      return this.check(_length(...args));
    },
    nonempty(...args) {
      return this.check(_minLength(1, ...args));
    },
    lowercase(params) {
      return this.check(_lowercase(params));
    },
    uppercase(params) {
      return this.check(_uppercase(params));
    },
    trim() {
      return this.check(_trim());
    },
    normalize(...args) {
      return this.check(_normalize(...args));
    },
    toLowerCase() {
      return this.check(_toLowerCase());
    },
    toUpperCase() {
      return this.check(_toUpperCase());
    },
    slugify() {
      return this.check(_slugify());
    }
  });
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function email2(params) {
  return _email(ZodEmail, params);
}
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function guid2(params) {
  return _guid(ZodGUID, params);
}
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function uuid2(params) {
  return _uuid(ZodUUID, params);
}
function uuidv4(params) {
  return _uuidv4(ZodUUID, params);
}
function uuidv6(params) {
  return _uuidv6(ZodUUID, params);
}
function uuidv7(params) {
  return _uuidv7(ZodUUID, params);
}
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function url(params) {
  return _url(ZodURL, params);
}
function httpUrl(params) {
  return _url(ZodURL, {
    protocol: regexes_exports.httpProtocol,
    hostname: regexes_exports.domain,
    ...util_exports.normalizeParams(params)
  });
}
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function emoji2(params) {
  return _emoji2(ZodEmoji, params);
}
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function nanoid2(params) {
  return _nanoid(ZodNanoID, params);
}
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function cuid3(params) {
  return _cuid(ZodCUID, params);
}
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function cuid22(params) {
  return _cuid2(ZodCUID2, params);
}
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function ulid2(params) {
  return _ulid(ZodULID, params);
}
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function xid2(params) {
  return _xid(ZodXID, params);
}
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function ksuid2(params) {
  return _ksuid(ZodKSUID, params);
}
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function ipv42(params) {
  return _ipv4(ZodIPv4, params);
}
var ZodMAC = /* @__PURE__ */ $constructor("ZodMAC", (inst, def) => {
  $ZodMAC.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function mac2(params) {
  return _mac(ZodMAC, params);
}
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function ipv62(params) {
  return _ipv6(ZodIPv6, params);
}
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function cidrv42(params) {
  return _cidrv4(ZodCIDRv4, params);
}
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function cidrv62(params) {
  return _cidrv6(ZodCIDRv6, params);
}
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function base642(params) {
  return _base64(ZodBase64, params);
}
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function base64url2(params) {
  return _base64url(ZodBase64URL, params);
}
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function e1642(params) {
  return _e164(ZodE164, params);
}
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function jwt(params) {
  return _jwt(ZodJWT, params);
}
var ZodCustomStringFormat = /* @__PURE__ */ $constructor("ZodCustomStringFormat", (inst, def) => {
  $ZodCustomStringFormat.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function stringFormat(format, fnOrRegex, _params = {}) {
  return _stringFormat(ZodCustomStringFormat, format, fnOrRegex, _params);
}
function hostname2(_params) {
  return _stringFormat(ZodCustomStringFormat, "hostname", regexes_exports.hostname, _params);
}
function hex2(_params) {
  return _stringFormat(ZodCustomStringFormat, "hex", regexes_exports.hex, _params);
}
function hash(alg, params) {
  const enc = params?.enc ?? "hex";
  const format = `${alg}_${enc}`;
  const regex = regexes_exports[format];
  if (!regex)
    throw new Error(`Unrecognized hash format: ${format}`);
  return _stringFormat(ZodCustomStringFormat, format, regex, params);
}
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => numberProcessor(inst, ctx, json2, params);
  _installLazyMethods(inst, "ZodNumber", {
    gt(value, params) {
      return this.check(_gt(value, params));
    },
    gte(value, params) {
      return this.check(_gte(value, params));
    },
    min(value, params) {
      return this.check(_gte(value, params));
    },
    lt(value, params) {
      return this.check(_lt(value, params));
    },
    lte(value, params) {
      return this.check(_lte(value, params));
    },
    max(value, params) {
      return this.check(_lte(value, params));
    },
    int(params) {
      return this.check(int(params));
    },
    safe(params) {
      return this.check(int(params));
    },
    positive(params) {
      return this.check(_gt(0, params));
    },
    nonnegative(params) {
      return this.check(_gte(0, params));
    },
    negative(params) {
      return this.check(_lt(0, params));
    },
    nonpositive(params) {
      return this.check(_lte(0, params));
    },
    multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    },
    step(value, params) {
      return this.check(_multipleOf(value, params));
    },
    finite() {
      return this;
    }
  });
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
function float32(params) {
  return _float32(ZodNumberFormat, params);
}
function float64(params) {
  return _float64(ZodNumberFormat, params);
}
function int32(params) {
  return _int32(ZodNumberFormat, params);
}
function uint32(params) {
  return _uint32(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => booleanProcessor(inst, ctx, json2, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodBigInt = /* @__PURE__ */ $constructor("ZodBigInt", (inst, def) => {
  $ZodBigInt.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => bigintProcessor(inst, ctx, json2, params);
  inst.gte = (value, params) => inst.check(_gte(value, params));
  inst.min = (value, params) => inst.check(_gte(value, params));
  inst.gt = (value, params) => inst.check(_gt(value, params));
  inst.gte = (value, params) => inst.check(_gte(value, params));
  inst.min = (value, params) => inst.check(_gte(value, params));
  inst.lt = (value, params) => inst.check(_lt(value, params));
  inst.lte = (value, params) => inst.check(_lte(value, params));
  inst.max = (value, params) => inst.check(_lte(value, params));
  inst.positive = (params) => inst.check(_gt(BigInt(0), params));
  inst.negative = (params) => inst.check(_lt(BigInt(0), params));
  inst.nonpositive = (params) => inst.check(_lte(BigInt(0), params));
  inst.nonnegative = (params) => inst.check(_gte(BigInt(0), params));
  inst.multipleOf = (value, params) => inst.check(_multipleOf(value, params));
  const bag = inst._zod.bag;
  inst.minValue = bag.minimum ?? null;
  inst.maxValue = bag.maximum ?? null;
  inst.format = bag.format ?? null;
});
function bigint2(params) {
  return _bigint(ZodBigInt, params);
}
var ZodBigIntFormat = /* @__PURE__ */ $constructor("ZodBigIntFormat", (inst, def) => {
  $ZodBigIntFormat.init(inst, def);
  ZodBigInt.init(inst, def);
});
function int64(params) {
  return _int64(ZodBigIntFormat, params);
}
function uint64(params) {
  return _uint64(ZodBigIntFormat, params);
}
var ZodSymbol = /* @__PURE__ */ $constructor("ZodSymbol", (inst, def) => {
  $ZodSymbol.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => symbolProcessor(inst, ctx, json2, params);
});
function symbol(params) {
  return _symbol(ZodSymbol, params);
}
var ZodUndefined = /* @__PURE__ */ $constructor("ZodUndefined", (inst, def) => {
  $ZodUndefined.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => undefinedProcessor(inst, ctx, json2, params);
});
function _undefined3(params) {
  return _undefined2(ZodUndefined, params);
}
var ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
  $ZodNull.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => nullProcessor(inst, ctx, json2, params);
});
function _null3(params) {
  return _null2(ZodNull, params);
}
var ZodAny = /* @__PURE__ */ $constructor("ZodAny", (inst, def) => {
  $ZodAny.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => anyProcessor(inst, ctx, json2, params);
});
function any() {
  return _any(ZodAny);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => unknownProcessor(inst, ctx, json2, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => neverProcessor(inst, ctx, json2, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodVoid = /* @__PURE__ */ $constructor("ZodVoid", (inst, def) => {
  $ZodVoid.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => voidProcessor(inst, ctx, json2, params);
});
function _void2(params) {
  return _void(ZodVoid, params);
}
var ZodDate = /* @__PURE__ */ $constructor("ZodDate", (inst, def) => {
  $ZodDate.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => dateProcessor(inst, ctx, json2, params);
  inst.min = (value, params) => inst.check(_gte(value, params));
  inst.max = (value, params) => inst.check(_lte(value, params));
  const c = inst._zod.bag;
  inst.minDate = c.minimum ? new Date(c.minimum) : null;
  inst.maxDate = c.maximum ? new Date(c.maximum) : null;
});
function date3(params) {
  return _date(ZodDate, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => arrayProcessor(inst, ctx, json2, params);
  inst.element = def.element;
  _installLazyMethods(inst, "ZodArray", {
    min(n, params) {
      return this.check(_minLength(n, params));
    },
    nonempty(params) {
      return this.check(_minLength(1, params));
    },
    max(n, params) {
      return this.check(_maxLength(n, params));
    },
    length(n, params) {
      return this.check(_length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
function keyof(schema) {
  const shape = schema._zod.def.shape;
  return _enum2(Object.keys(shape));
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => objectProcessor(inst, ctx, json2, params);
  util_exports.defineLazy(inst, "shape", () => {
    return def.shape;
  });
  _installLazyMethods(inst, "ZodObject", {
    keyof() {
      return _enum2(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone({ ...this._zod.def, catchall });
    },
    passthrough() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    loose() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    strict() {
      return this.clone({ ...this._zod.def, catchall: never() });
    },
    strip() {
      return this.clone({ ...this._zod.def, catchall: void 0 });
    },
    extend(incoming) {
      return util_exports.extend(this, incoming);
    },
    safeExtend(incoming) {
      return util_exports.safeExtend(this, incoming);
    },
    merge(other) {
      return util_exports.merge(this, other);
    },
    pick(mask) {
      return util_exports.pick(this, mask);
    },
    omit(mask) {
      return util_exports.omit(this, mask);
    },
    partial(...args) {
      return util_exports.partial(ZodOptional, this, args[0]);
    },
    required(...args) {
      return util_exports.required(ZodNonOptional, this, args[0]);
    }
  });
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...util_exports.normalizeParams(params)
  };
  return new ZodObject(def);
}
function strictObject(shape, params) {
  return new ZodObject({
    type: "object",
    shape,
    catchall: never(),
    ...util_exports.normalizeParams(params)
  });
}
function looseObject(shape, params) {
  return new ZodObject({
    type: "object",
    shape,
    catchall: unknown(),
    ...util_exports.normalizeParams(params)
  });
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => unionProcessor(inst, ctx, json2, params);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...util_exports.normalizeParams(params)
  });
}
var ZodXor = /* @__PURE__ */ $constructor("ZodXor", (inst, def) => {
  ZodUnion.init(inst, def);
  $ZodXor.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => unionProcessor(inst, ctx, json2, params);
  inst.options = def.options;
});
function xor(options, params) {
  return new ZodXor({
    type: "union",
    options,
    inclusive: false,
    ...util_exports.normalizeParams(params)
  });
}
var ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("ZodDiscriminatedUnion", (inst, def) => {
  ZodUnion.init(inst, def);
  $ZodDiscriminatedUnion.init(inst, def);
});
function discriminatedUnion(discriminator, options, params) {
  return new ZodDiscriminatedUnion({
    type: "union",
    options,
    discriminator,
    ...util_exports.normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => intersectionProcessor(inst, ctx, json2, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodTuple = /* @__PURE__ */ $constructor("ZodTuple", (inst, def) => {
  $ZodTuple.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => tupleProcessor(inst, ctx, json2, params);
  inst.rest = (rest) => inst.clone({
    ...inst._zod.def,
    rest
  });
});
function tuple(items, _paramsOrRest, _params) {
  const hasRest = _paramsOrRest instanceof $ZodType;
  const params = hasRest ? _params : _paramsOrRest;
  const rest = hasRest ? _paramsOrRest : null;
  return new ZodTuple({
    type: "tuple",
    items,
    rest,
    ...util_exports.normalizeParams(params)
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => recordProcessor(inst, ctx, json2, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...util_exports.normalizeParams(valueType)
    });
  }
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...util_exports.normalizeParams(params)
  });
}
function partialRecord(keyType, valueType, params) {
  const k = clone(keyType);
  k._zod.values = void 0;
  return new ZodRecord({
    type: "record",
    keyType: k,
    valueType,
    ...util_exports.normalizeParams(params)
  });
}
function looseRecord(keyType, valueType, params) {
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    mode: "loose",
    ...util_exports.normalizeParams(params)
  });
}
var ZodMap = /* @__PURE__ */ $constructor("ZodMap", (inst, def) => {
  $ZodMap.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => mapProcessor(inst, ctx, json2, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
  inst.min = (...args) => inst.check(_minSize(...args));
  inst.nonempty = (params) => inst.check(_minSize(1, params));
  inst.max = (...args) => inst.check(_maxSize(...args));
  inst.size = (...args) => inst.check(_size(...args));
});
function map(keyType, valueType, params) {
  return new ZodMap({
    type: "map",
    keyType,
    valueType,
    ...util_exports.normalizeParams(params)
  });
}
var ZodSet = /* @__PURE__ */ $constructor("ZodSet", (inst, def) => {
  $ZodSet.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => setProcessor(inst, ctx, json2, params);
  inst.min = (...args) => inst.check(_minSize(...args));
  inst.nonempty = (params) => inst.check(_minSize(1, params));
  inst.max = (...args) => inst.check(_maxSize(...args));
  inst.size = (...args) => inst.check(_size(...args));
});
function set(valueType, params) {
  return new ZodSet({
    type: "set",
    valueType,
    ...util_exports.normalizeParams(params)
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => enumProcessor(inst, ctx, json2, params);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...util_exports.normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...util_exports.normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum2(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...util_exports.normalizeParams(params)
  });
}
function nativeEnum(entries, params) {
  return new ZodEnum({
    type: "enum",
    entries,
    ...util_exports.normalizeParams(params)
  });
}
var ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
  $ZodLiteral.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => literalProcessor(inst, ctx, json2, params);
  inst.values = new Set(def.values);
  Object.defineProperty(inst, "value", {
    get() {
      if (def.values.length > 1) {
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      }
      return def.values[0];
    }
  });
});
function literal(value, params) {
  return new ZodLiteral({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...util_exports.normalizeParams(params)
  });
}
var ZodFile = /* @__PURE__ */ $constructor("ZodFile", (inst, def) => {
  $ZodFile.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => fileProcessor(inst, ctx, json2, params);
  inst.min = (size, params) => inst.check(_minSize(size, params));
  inst.max = (size, params) => inst.check(_maxSize(size, params));
  inst.mime = (types, params) => inst.check(_mime(Array.isArray(types) ? types : [types], params));
});
function file(params) {
  return _file(ZodFile, params);
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => transformProcessor(inst, ctx, json2, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(util_exports.issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(util_exports.issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output2) => {
        payload.value = output2;
        payload.fallback = true;
        return payload;
      });
    }
    payload.value = output;
    payload.fallback = true;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => optionalProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => optionalProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => nullableProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
function nullish2(innerType) {
  return optional(nullable(innerType));
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => defaultProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default2(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : util_exports.shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => prefaultProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : util_exports.shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => nonoptionalProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...util_exports.normalizeParams(params)
  });
}
var ZodSuccess = /* @__PURE__ */ $constructor("ZodSuccess", (inst, def) => {
  $ZodSuccess.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => successProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function success(innerType) {
  return new ZodSuccess({
    type: "success",
    innerType
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => catchProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch2(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodNaN = /* @__PURE__ */ $constructor("ZodNaN", (inst, def) => {
  $ZodNaN.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => nanProcessor(inst, ctx, json2, params);
});
function nan(params) {
  return _nan(ZodNaN, params);
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => pipeProcessor(inst, ctx, json2, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
    // ...util.normalizeParams(params),
  });
}
var ZodCodec = /* @__PURE__ */ $constructor("ZodCodec", (inst, def) => {
  ZodPipe.init(inst, def);
  $ZodCodec.init(inst, def);
});
function codec(in_, out, params) {
  return new ZodCodec({
    type: "pipe",
    in: in_,
    out,
    transform: params.decode,
    reverseTransform: params.encode
  });
}
function invertCodec(codec2) {
  const def = codec2._zod.def;
  return new ZodCodec({
    type: "pipe",
    in: def.out,
    out: def.in,
    transform: def.reverseTransform,
    reverseTransform: def.transform
  });
}
var ZodPreprocess = /* @__PURE__ */ $constructor("ZodPreprocess", (inst, def) => {
  ZodPipe.init(inst, def);
  $ZodPreprocess.init(inst, def);
});
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => readonlyProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodTemplateLiteral = /* @__PURE__ */ $constructor("ZodTemplateLiteral", (inst, def) => {
  $ZodTemplateLiteral.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => templateLiteralProcessor(inst, ctx, json2, params);
});
function templateLiteral(parts, params) {
  return new ZodTemplateLiteral({
    type: "template_literal",
    parts,
    ...util_exports.normalizeParams(params)
  });
}
var ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
  $ZodLazy.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => lazyProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.getter();
});
function lazy(getter) {
  return new ZodLazy({
    type: "lazy",
    getter
  });
}
var ZodPromise = /* @__PURE__ */ $constructor("ZodPromise", (inst, def) => {
  $ZodPromise.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => promiseProcessor(inst, ctx, json2, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function promise(innerType) {
  return new ZodPromise({
    type: "promise",
    innerType
  });
}
var ZodFunction = /* @__PURE__ */ $constructor("ZodFunction", (inst, def) => {
  $ZodFunction.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => functionProcessor(inst, ctx, json2, params);
});
function _function(params) {
  return new ZodFunction({
    type: "function",
    input: Array.isArray(params?.input) ? tuple(params?.input) : params?.input ?? array(unknown()),
    output: params?.output ?? unknown()
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json2, params) => customProcessor(inst, ctx, json2, params);
});
function check(fn) {
  const ch = new $ZodCheck({
    check: "custom"
    // ...util.normalizeParams(params),
  });
  ch._zod.check = fn;
  return ch;
}
function custom(fn, _params) {
  return _custom(ZodCustom, fn ?? (() => true), _params);
}
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
var describe2 = describe;
var meta2 = meta;
function _instanceof(cls, params = {}) {
  const inst = new ZodCustom({
    type: "custom",
    check: "custom",
    fn: (data) => data instanceof cls,
    abort: true,
    ...util_exports.normalizeParams(params)
  });
  inst._zod.bag.Class = cls;
  inst._zod.check = (payload) => {
    if (!(payload.value instanceof cls)) {
      payload.issues.push({
        code: "invalid_type",
        expected: cls.name,
        input: payload.value,
        inst,
        path: [...inst._zod.def.path ?? []]
      });
    }
  };
  return inst;
}
var stringbool = (...args) => _stringbool({
  Codec: ZodCodec,
  Boolean: ZodBoolean,
  String: ZodString
}, ...args);
function json(params) {
  const jsonSchema = lazy(() => {
    return union([string2(params), number2(), boolean2(), _null3(), array(jsonSchema), record(string2(), jsonSchema)]);
  });
  return jsonSchema;
}
function preprocess(fn, schema) {
  return new ZodPreprocess({
    type: "pipe",
    in: transform(fn),
    out: schema
  });
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/compat.js
var ZodIssueCode = {
  invalid_type: "invalid_type",
  too_big: "too_big",
  too_small: "too_small",
  invalid_format: "invalid_format",
  not_multiple_of: "not_multiple_of",
  unrecognized_keys: "unrecognized_keys",
  invalid_union: "invalid_union",
  invalid_key: "invalid_key",
  invalid_element: "invalid_element",
  invalid_value: "invalid_value",
  custom: "custom"
};
function setErrorMap(map2) {
  config({
    customError: map2
  });
}
function getErrorMap() {
  return config().customError;
}
var ZodFirstPartyTypeKind;
/* @__PURE__ */ (function(ZodFirstPartyTypeKind2) {
})(ZodFirstPartyTypeKind || (ZodFirstPartyTypeKind = {}));

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/from-json-schema.js
var z = {
  ...schemas_exports2,
  ...checks_exports2,
  iso: iso_exports
};
var RECOGNIZED_KEYS = /* @__PURE__ */ new Set([
  // Schema identification
  "$schema",
  "$ref",
  "$defs",
  "definitions",
  // Core schema keywords
  "$id",
  "id",
  "$comment",
  "$anchor",
  "$vocabulary",
  "$dynamicRef",
  "$dynamicAnchor",
  // Type
  "type",
  "enum",
  "const",
  // Composition
  "anyOf",
  "oneOf",
  "allOf",
  "not",
  // Object
  "properties",
  "required",
  "additionalProperties",
  "patternProperties",
  "propertyNames",
  "minProperties",
  "maxProperties",
  // Array
  "items",
  "prefixItems",
  "additionalItems",
  "minItems",
  "maxItems",
  "uniqueItems",
  "contains",
  "minContains",
  "maxContains",
  // String
  "minLength",
  "maxLength",
  "pattern",
  "format",
  // Number
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  // Already handled metadata
  "description",
  "default",
  // Content
  "contentEncoding",
  "contentMediaType",
  "contentSchema",
  // Unsupported (error-throwing)
  "unevaluatedItems",
  "unevaluatedProperties",
  "if",
  "then",
  "else",
  "dependentSchemas",
  "dependentRequired",
  // OpenAPI
  "nullable",
  "readOnly"
]);
function detectVersion(schema, defaultTarget) {
  const $schema = schema.$schema;
  if ($schema === "https://json-schema.org/draft/2020-12/schema") {
    return "draft-2020-12";
  }
  if ($schema === "http://json-schema.org/draft-07/schema#") {
    return "draft-7";
  }
  if ($schema === "http://json-schema.org/draft-04/schema#") {
    return "draft-4";
  }
  return defaultTarget ?? "draft-2020-12";
}
function resolveRef(ref, ctx) {
  if (!ref.startsWith("#")) {
    throw new Error("External $ref is not supported, only local refs (#/...) are allowed");
  }
  const path = ref.slice(1).split("/").filter(Boolean);
  if (path.length === 0) {
    return ctx.rootSchema;
  }
  const defsKey = ctx.version === "draft-2020-12" ? "$defs" : "definitions";
  if (path[0] === defsKey) {
    const key = path[1];
    if (!key || !ctx.defs[key]) {
      throw new Error(`Reference not found: ${ref}`);
    }
    return ctx.defs[key];
  }
  throw new Error(`Reference not found: ${ref}`);
}
function convertBaseSchema(schema, ctx) {
  if (schema.not !== void 0) {
    if (typeof schema.not === "object" && Object.keys(schema.not).length === 0) {
      return z.never();
    }
    throw new Error("not is not supported in Zod (except { not: {} } for never)");
  }
  if (schema.unevaluatedItems !== void 0) {
    throw new Error("unevaluatedItems is not supported");
  }
  if (schema.unevaluatedProperties !== void 0) {
    throw new Error("unevaluatedProperties is not supported");
  }
  if (schema.if !== void 0 || schema.then !== void 0 || schema.else !== void 0) {
    throw new Error("Conditional schemas (if/then/else) are not supported");
  }
  if (schema.dependentSchemas !== void 0 || schema.dependentRequired !== void 0) {
    throw new Error("dependentSchemas and dependentRequired are not supported");
  }
  if (schema.$ref) {
    const refPath = schema.$ref;
    if (ctx.refs.has(refPath)) {
      return ctx.refs.get(refPath);
    }
    if (ctx.processing.has(refPath)) {
      return z.lazy(() => {
        if (!ctx.refs.has(refPath)) {
          throw new Error(`Circular reference not resolved: ${refPath}`);
        }
        return ctx.refs.get(refPath);
      });
    }
    ctx.processing.add(refPath);
    const resolved = resolveRef(refPath, ctx);
    const zodSchema2 = convertSchema(resolved, ctx);
    ctx.refs.set(refPath, zodSchema2);
    ctx.processing.delete(refPath);
    return zodSchema2;
  }
  if (schema.enum !== void 0) {
    const enumValues = schema.enum;
    if (ctx.version === "openapi-3.0" && schema.nullable === true && enumValues.length === 1 && enumValues[0] === null) {
      return z.null();
    }
    if (enumValues.length === 0) {
      return z.never();
    }
    if (enumValues.length === 1) {
      return z.literal(enumValues[0]);
    }
    if (enumValues.every((v) => typeof v === "string")) {
      return z.enum(enumValues);
    }
    const literalSchemas = enumValues.map((v) => z.literal(v));
    if (literalSchemas.length < 2) {
      return literalSchemas[0];
    }
    return z.union([literalSchemas[0], literalSchemas[1], ...literalSchemas.slice(2)]);
  }
  if (schema.const !== void 0) {
    return z.literal(schema.const);
  }
  const type = schema.type;
  if (Array.isArray(type)) {
    const typeSchemas = type.map((t) => {
      const typeSchema = { ...schema, type: t };
      return convertBaseSchema(typeSchema, ctx);
    });
    if (typeSchemas.length === 0) {
      return z.never();
    }
    if (typeSchemas.length === 1) {
      return typeSchemas[0];
    }
    return z.union(typeSchemas);
  }
  if (!type) {
    return z.any();
  }
  let zodSchema;
  switch (type) {
    case "string": {
      let stringSchema = z.string();
      if (schema.format) {
        const format = schema.format;
        if (format === "email") {
          stringSchema = stringSchema.check(z.email());
        } else if (format === "uri" || format === "uri-reference") {
          stringSchema = stringSchema.check(z.url());
        } else if (format === "uuid" || format === "guid") {
          stringSchema = stringSchema.check(z.uuid());
        } else if (format === "date-time") {
          stringSchema = stringSchema.check(z.iso.datetime());
        } else if (format === "date") {
          stringSchema = stringSchema.check(z.iso.date());
        } else if (format === "time") {
          stringSchema = stringSchema.check(z.iso.time());
        } else if (format === "duration") {
          stringSchema = stringSchema.check(z.iso.duration());
        } else if (format === "ipv4") {
          stringSchema = stringSchema.check(z.ipv4());
        } else if (format === "ipv6") {
          stringSchema = stringSchema.check(z.ipv6());
        } else if (format === "mac") {
          stringSchema = stringSchema.check(z.mac());
        } else if (format === "cidr") {
          stringSchema = stringSchema.check(z.cidrv4());
        } else if (format === "cidr-v6") {
          stringSchema = stringSchema.check(z.cidrv6());
        } else if (format === "base64") {
          stringSchema = stringSchema.check(z.base64());
        } else if (format === "base64url") {
          stringSchema = stringSchema.check(z.base64url());
        } else if (format === "e164") {
          stringSchema = stringSchema.check(z.e164());
        } else if (format === "jwt") {
          stringSchema = stringSchema.check(z.jwt());
        } else if (format === "emoji") {
          stringSchema = stringSchema.check(z.emoji());
        } else if (format === "nanoid") {
          stringSchema = stringSchema.check(z.nanoid());
        } else if (format === "cuid") {
          stringSchema = stringSchema.check(z.cuid());
        } else if (format === "cuid2") {
          stringSchema = stringSchema.check(z.cuid2());
        } else if (format === "ulid") {
          stringSchema = stringSchema.check(z.ulid());
        } else if (format === "xid") {
          stringSchema = stringSchema.check(z.xid());
        } else if (format === "ksuid") {
          stringSchema = stringSchema.check(z.ksuid());
        }
      }
      if (typeof schema.minLength === "number") {
        stringSchema = stringSchema.min(schema.minLength);
      }
      if (typeof schema.maxLength === "number") {
        stringSchema = stringSchema.max(schema.maxLength);
      }
      if (schema.pattern) {
        stringSchema = stringSchema.regex(new RegExp(schema.pattern));
      }
      zodSchema = stringSchema;
      break;
    }
    case "number":
    case "integer": {
      let numberSchema = type === "integer" ? z.number().int() : z.number();
      if (typeof schema.minimum === "number") {
        numberSchema = numberSchema.min(schema.minimum);
      }
      if (typeof schema.maximum === "number") {
        numberSchema = numberSchema.max(schema.maximum);
      }
      if (typeof schema.exclusiveMinimum === "number") {
        numberSchema = numberSchema.gt(schema.exclusiveMinimum);
      } else if (schema.exclusiveMinimum === true && typeof schema.minimum === "number") {
        numberSchema = numberSchema.gt(schema.minimum);
      }
      if (typeof schema.exclusiveMaximum === "number") {
        numberSchema = numberSchema.lt(schema.exclusiveMaximum);
      } else if (schema.exclusiveMaximum === true && typeof schema.maximum === "number") {
        numberSchema = numberSchema.lt(schema.maximum);
      }
      if (typeof schema.multipleOf === "number") {
        numberSchema = numberSchema.multipleOf(schema.multipleOf);
      }
      zodSchema = numberSchema;
      break;
    }
    case "boolean": {
      zodSchema = z.boolean();
      break;
    }
    case "null": {
      zodSchema = z.null();
      break;
    }
    case "object": {
      const shape = {};
      const properties = schema.properties || {};
      const requiredSet = new Set(schema.required || []);
      for (const [key, propSchema] of Object.entries(properties)) {
        const propZodSchema = convertSchema(propSchema, ctx);
        shape[key] = requiredSet.has(key) ? propZodSchema : propZodSchema.optional();
      }
      if (schema.propertyNames) {
        const keySchema = convertSchema(schema.propertyNames, ctx);
        const valueSchema = schema.additionalProperties && typeof schema.additionalProperties === "object" ? convertSchema(schema.additionalProperties, ctx) : z.any();
        if (Object.keys(shape).length === 0) {
          zodSchema = z.record(keySchema, valueSchema);
          break;
        }
        const objectSchema2 = z.object(shape).passthrough();
        const recordSchema = z.looseRecord(keySchema, valueSchema);
        zodSchema = z.intersection(objectSchema2, recordSchema);
        break;
      }
      if (schema.patternProperties) {
        const patternProps = schema.patternProperties;
        const patternKeys = Object.keys(patternProps);
        const looseRecords = [];
        for (const pattern of patternKeys) {
          const patternValue = convertSchema(patternProps[pattern], ctx);
          const keySchema = z.string().regex(new RegExp(pattern));
          looseRecords.push(z.looseRecord(keySchema, patternValue));
        }
        const schemasToIntersect = [];
        if (Object.keys(shape).length > 0) {
          schemasToIntersect.push(z.object(shape).passthrough());
        }
        schemasToIntersect.push(...looseRecords);
        if (schemasToIntersect.length === 0) {
          zodSchema = z.object({}).passthrough();
        } else if (schemasToIntersect.length === 1) {
          zodSchema = schemasToIntersect[0];
        } else {
          let result = z.intersection(schemasToIntersect[0], schemasToIntersect[1]);
          for (let i = 2; i < schemasToIntersect.length; i++) {
            result = z.intersection(result, schemasToIntersect[i]);
          }
          zodSchema = result;
        }
        break;
      }
      const objectSchema = z.object(shape);
      if (schema.additionalProperties === false) {
        zodSchema = objectSchema.strict();
      } else if (typeof schema.additionalProperties === "object") {
        zodSchema = objectSchema.catchall(convertSchema(schema.additionalProperties, ctx));
      } else {
        zodSchema = objectSchema.passthrough();
      }
      break;
    }
    case "array": {
      const prefixItems = schema.prefixItems;
      const items = schema.items;
      if (prefixItems && Array.isArray(prefixItems)) {
        const tupleItems = prefixItems.map((item) => convertSchema(item, ctx));
        const rest = items && typeof items === "object" && !Array.isArray(items) ? convertSchema(items, ctx) : void 0;
        if (rest) {
          zodSchema = z.tuple(tupleItems).rest(rest);
        } else {
          zodSchema = z.tuple(tupleItems);
        }
        if (typeof schema.minItems === "number") {
          zodSchema = zodSchema.check(z.minLength(schema.minItems));
        }
        if (typeof schema.maxItems === "number") {
          zodSchema = zodSchema.check(z.maxLength(schema.maxItems));
        }
      } else if (Array.isArray(items)) {
        const tupleItems = items.map((item) => convertSchema(item, ctx));
        const rest = schema.additionalItems && typeof schema.additionalItems === "object" ? convertSchema(schema.additionalItems, ctx) : void 0;
        if (rest) {
          zodSchema = z.tuple(tupleItems).rest(rest);
        } else {
          zodSchema = z.tuple(tupleItems);
        }
        if (typeof schema.minItems === "number") {
          zodSchema = zodSchema.check(z.minLength(schema.minItems));
        }
        if (typeof schema.maxItems === "number") {
          zodSchema = zodSchema.check(z.maxLength(schema.maxItems));
        }
      } else if (items !== void 0) {
        const element = convertSchema(items, ctx);
        let arraySchema = z.array(element);
        if (typeof schema.minItems === "number") {
          arraySchema = arraySchema.min(schema.minItems);
        }
        if (typeof schema.maxItems === "number") {
          arraySchema = arraySchema.max(schema.maxItems);
        }
        zodSchema = arraySchema;
      } else {
        zodSchema = z.array(z.any());
      }
      break;
    }
    default:
      throw new Error(`Unsupported type: ${type}`);
  }
  return zodSchema;
}
function convertSchema(schema, ctx) {
  if (typeof schema === "boolean") {
    return schema ? z.any() : z.never();
  }
  let baseSchema = convertBaseSchema(schema, ctx);
  const hasExplicitType = schema.type || schema.enum !== void 0 || schema.const !== void 0;
  if (schema.anyOf && Array.isArray(schema.anyOf)) {
    const options = schema.anyOf.map((s) => convertSchema(s, ctx));
    const anyOfUnion = z.union(options);
    baseSchema = hasExplicitType ? z.intersection(baseSchema, anyOfUnion) : anyOfUnion;
  }
  if (schema.oneOf && Array.isArray(schema.oneOf)) {
    const options = schema.oneOf.map((s) => convertSchema(s, ctx));
    const oneOfUnion = z.xor(options);
    baseSchema = hasExplicitType ? z.intersection(baseSchema, oneOfUnion) : oneOfUnion;
  }
  if (schema.allOf && Array.isArray(schema.allOf)) {
    if (schema.allOf.length === 0) {
      baseSchema = hasExplicitType ? baseSchema : z.any();
    } else {
      let result = hasExplicitType ? baseSchema : convertSchema(schema.allOf[0], ctx);
      const startIdx = hasExplicitType ? 0 : 1;
      for (let i = startIdx; i < schema.allOf.length; i++) {
        result = z.intersection(result, convertSchema(schema.allOf[i], ctx));
      }
      baseSchema = result;
    }
  }
  if (schema.nullable === true && ctx.version === "openapi-3.0") {
    baseSchema = z.nullable(baseSchema);
  }
  if (schema.readOnly === true) {
    baseSchema = z.readonly(baseSchema);
  }
  if (schema.default !== void 0) {
    baseSchema = baseSchema.default(schema.default);
  }
  const extraMeta = {};
  const coreMetadataKeys = ["$id", "id", "$comment", "$anchor", "$vocabulary", "$dynamicRef", "$dynamicAnchor"];
  for (const key of coreMetadataKeys) {
    if (key in schema) {
      extraMeta[key] = schema[key];
    }
  }
  const contentMetadataKeys = ["contentEncoding", "contentMediaType", "contentSchema"];
  for (const key of contentMetadataKeys) {
    if (key in schema) {
      extraMeta[key] = schema[key];
    }
  }
  for (const key of Object.keys(schema)) {
    if (!RECOGNIZED_KEYS.has(key)) {
      extraMeta[key] = schema[key];
    }
  }
  if (Object.keys(extraMeta).length > 0) {
    ctx.registry.add(baseSchema, extraMeta);
  }
  if (schema.description) {
    baseSchema = baseSchema.describe(schema.description);
  }
  return baseSchema;
}
function fromJSONSchema(schema, params) {
  if (typeof schema === "boolean") {
    return schema ? z.any() : z.never();
  }
  let normalized;
  try {
    normalized = JSON.parse(JSON.stringify(schema));
  } catch {
    throw new Error("fromJSONSchema input is not valid JSON (possibly cyclic); use $defs/$ref for recursive schemas");
  }
  const version2 = detectVersion(normalized, params?.defaultTarget);
  const defs = normalized.$defs || normalized.definitions || {};
  const ctx = {
    version: version2,
    defs,
    refs: /* @__PURE__ */ new Map(),
    processing: /* @__PURE__ */ new Set(),
    rootSchema: normalized,
    registry: params?.registry ?? globalRegistry
  };
  return convertSchema(normalized, ctx);
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/coerce.js
var coerce_exports = {};
__export(coerce_exports, {
  bigint: () => bigint3,
  boolean: () => boolean3,
  date: () => date4,
  number: () => number3,
  string: () => string3
});
function string3(params) {
  return _coercedString(ZodString, params);
}
function number3(params) {
  return _coercedNumber(ZodNumber, params);
}
function boolean3(params) {
  return _coercedBoolean(ZodBoolean, params);
}
function bigint3(params) {
  return _coercedBigint(ZodBigInt, params);
}
function date4(params) {
  return _coercedDate(ZodDate, params);
}

// ../deepseek-harness/node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/classic/external.js
config(en_default());

// mode/remote.js
var _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_parameter_1$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_parameter_1$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_parameter_1$schema$value ??= external_exports.union([external_exports.literal("observe"), external_exports.literal("instant")]);
var _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_result$schema$value ??= external_exports.void();
var _deepseek_ai_dsh_api_meeting_controller_meeting_createMeetingDirectory_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_createMeetingDirectory_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_createMeetingDirectory_result$schema$value ??= external_exports.string();
var _deepseek_ai_dsh_api_meeting_controller_meeting_enrollVoice_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_enrollVoice_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_enrollVoice_parameter_0$schema$value ??= external_exports.object({
  "providerId": external_exports.string().readonly(),
  "clip": external_exports.string().readonly()
});
var _deepseek_ai_dsh_api_meeting_controller_meeting_enrollVoice_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_enrollVoice_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_enrollVoice_result$schema$value ??= external_exports.void();
var _deepseek_ai_dsh_api_meeting_controller_meeting_environment_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_environment_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_environment_result$schema$value ??= external_exports.object({
  "providers": external_exports.array(external_exports.object({
    "id": external_exports.string().readonly(),
    "label": external_exports.string().readonly(),
    "credentialRef": external_exports.string().readonly()
  })).readonly(),
  "defaultProvider": external_exports.string().readonly(),
  "defaultLanguage": external_exports.string().readonly().optional(),
  "voiceprintProviderId": external_exports.string().readonly().optional()
});
var _deepseek_ai_dsh_api_meeting_controller_meeting_follow_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_follow_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_follow_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_follow_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_follow_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_follow_result$schema$value ??= external_exports.union([external_exports.object({
  "type": external_exports.literal("snapshot").readonly(),
  "sequence": external_exports.number().readonly(),
  "info": external_exports.union([external_exports.literal(null), external_exports.object({
    "id": external_exports.intersection(external_exports.string(), external_exports.unknown()).readonly(),
    "provider": external_exports.string().readonly(),
    "providerLabel": external_exports.string().readonly(),
    "language": external_exports.string().readonly().optional(),
    "sources": external_exports.object({
      "mic": external_exports.boolean().readonly(),
      "others": external_exports.boolean().readonly()
    }).readonly(),
    "phase": external_exports.union([external_exports.literal("recording"), external_exports.literal("stopping"), external_exports.literal("stopped")]).readonly(),
    "startedAt": external_exports.number().readonly(),
    "segments": external_exports.number().readonly(),
    "stopReason": external_exports.union([external_exports.literal("user"), external_exports.literal("error"), external_exports.literal("session-closed")]).readonly().optional(),
    "error": external_exports.string().readonly().optional()
  })]).readonly(),
  "partials": external_exports.array(external_exports.object({
    "source": external_exports.union([external_exports.literal("mic"), external_exports.literal("others")]).readonly(),
    "speaker": external_exports.string().readonly(),
    "text": external_exports.string().readonly()
  })).readonly()
}), external_exports.object({
  "type": external_exports.literal("partial").readonly(),
  "sequence": external_exports.number().readonly(),
  "partial": external_exports.object({
    "source": external_exports.union([external_exports.literal("mic"), external_exports.literal("others")]).readonly(),
    "speaker": external_exports.string().readonly(),
    "text": external_exports.string().readonly()
  }).readonly()
}), external_exports.object({
  "type": external_exports.literal("state").readonly(),
  "sequence": external_exports.number().readonly(),
  "info": external_exports.object({
    "id": external_exports.intersection(external_exports.string(), external_exports.unknown()).readonly(),
    "provider": external_exports.string().readonly(),
    "providerLabel": external_exports.string().readonly(),
    "language": external_exports.string().readonly().optional(),
    "sources": external_exports.object({
      "mic": external_exports.boolean().readonly(),
      "others": external_exports.boolean().readonly()
    }).readonly(),
    "phase": external_exports.union([external_exports.literal("recording"), external_exports.literal("stopping"), external_exports.literal("stopped")]).readonly(),
    "startedAt": external_exports.number().readonly(),
    "segments": external_exports.number().readonly(),
    "stopReason": external_exports.union([external_exports.literal("user"), external_exports.literal("error"), external_exports.literal("session-closed")]).readonly().optional(),
    "error": external_exports.string().readonly().optional()
  }).readonly()
})]);
var _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_parameter_1$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_parameter_1$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_parameter_1$schema$value ??= external_exports.boolean();
var _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_result$schema$value ??= external_exports.object({
  "note": external_exports.object({
    "text": external_exports.string().readonly(),
    "version": external_exports.number().readonly(),
    "coveredSeq": external_exports.number().readonly(),
    "pinned": external_exports.boolean().readonly().optional()
  }).readonly(),
  "mode": external_exports.union([external_exports.literal("observe"), external_exports.literal("instant")]).readonly(),
  "answers": external_exports.array(external_exports.object({
    "meetingId": external_exports.intersection(external_exports.string(), external_exports.unknown()).readonly(),
    "sourceTurnIds": external_exports.array(external_exports.string()).readonly(),
    "id": external_exports.string().readonly(),
    "createdAt": external_exports.number().readonly(),
    "question": external_exports.string().readonly(),
    "text": external_exports.string().readonly(),
    "status": external_exports.union([external_exports.literal("pending"), external_exports.literal("complete"), external_exports.literal("stale"), external_exports.literal("failed")]).readonly(),
    "noteVersion": external_exports.number().readonly()
  })).readonly(),
  "error": external_exports.union([external_exports.literal(null), external_exports.string()]).readonly(),
  "noteUpdating": external_exports.boolean().readonly().optional(),
  "model": external_exports.union([external_exports.literal(null), external_exports.object({
    "provider": external_exports.string().readonly(),
    "model": external_exports.string().readonly(),
    "reasoningEffort": external_exports.string().readonly().optional()
  })]).readonly().optional(),
  "defaultModel": external_exports.object({
    "provider": external_exports.string().readonly(),
    "model": external_exports.string().readonly(),
    "reasoningEffort": external_exports.string().readonly().optional()
  }).readonly().optional()
});
var _deepseek_ai_dsh_api_meeting_controller_meeting_recordings_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_recordings_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_recordings_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_recordings_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_recordings_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_recordings_result$schema$value ??= external_exports.array(external_exports.object({
  "meetingId": external_exports.intersection(external_exports.string(), external_exports.unknown()).readonly(),
  "startedAt": external_exports.number().readonly(),
  "durationMs": external_exports.number().readonly(),
  "bytes": external_exports.number().readonly()
}));
var _deepseek_ai_dsh_api_meeting_controller_meeting_refreshAssistantNote_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_refreshAssistantNote_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_refreshAssistantNote_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_refreshAssistantNote_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_refreshAssistantNote_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_refreshAssistantNote_result$schema$value ??= external_exports.void();
var _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_parameter_1$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_parameter_1$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_parameter_1$schema$value ??= external_exports.string();
var _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_result$schema$value ??= external_exports.void();
var _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_parameter_1$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_parameter_1$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_parameter_1$schema$value ??= external_exports.union([external_exports.literal(null), external_exports.object({
  "provider": external_exports.string().readonly(),
  "model": external_exports.string().readonly(),
  "reasoningEffort": external_exports.string().readonly().optional()
})]);
var _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_result$schema$value ??= external_exports.void();
var _deepseek_ai_dsh_api_meeting_controller_meeting_start_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_start_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_start_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_start_parameter_1$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_start_parameter_1$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_start_parameter_1$schema$value ??= external_exports.object({
  "provider": external_exports.string().readonly(),
  "language": external_exports.string().readonly().optional(),
  "sources": external_exports.object({
    "mic": external_exports.boolean().readonly(),
    "others": external_exports.boolean().readonly()
  }).readonly(),
  "headphonesDetected": external_exports.boolean().readonly().optional()
});
var _deepseek_ai_dsh_api_meeting_controller_meeting_start_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_start_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_start_result$schema$value ??= external_exports.object({
  "id": external_exports.intersection(external_exports.string(), external_exports.unknown()).readonly(),
  "provider": external_exports.string().readonly(),
  "providerLabel": external_exports.string().readonly(),
  "language": external_exports.string().readonly().optional(),
  "sources": external_exports.object({
    "mic": external_exports.boolean().readonly(),
    "others": external_exports.boolean().readonly()
  }).readonly(),
  "phase": external_exports.union([external_exports.literal("recording"), external_exports.literal("stopping"), external_exports.literal("stopped")]).readonly(),
  "startedAt": external_exports.number().readonly(),
  "segments": external_exports.number().readonly(),
  "stopReason": external_exports.union([external_exports.literal("user"), external_exports.literal("error"), external_exports.literal("session-closed")]).readonly().optional(),
  "error": external_exports.string().readonly().optional()
});
var _deepseek_ai_dsh_api_meeting_controller_meeting_stop_parameter_0$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_stop_parameter_0$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_stop_parameter_0$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_stop_parameter_1$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_stop_parameter_1$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_stop_parameter_1$schema$value ??= external_exports.intersection(external_exports.string(), external_exports.unknown());
var _deepseek_ai_dsh_api_meeting_controller_meeting_stop_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_stop_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_stop_result$schema$value ??= external_exports.object({
  "id": external_exports.intersection(external_exports.string(), external_exports.unknown()).readonly(),
  "provider": external_exports.string().readonly(),
  "providerLabel": external_exports.string().readonly(),
  "language": external_exports.string().readonly().optional(),
  "sources": external_exports.object({
    "mic": external_exports.boolean().readonly(),
    "others": external_exports.boolean().readonly()
  }).readonly(),
  "phase": external_exports.union([external_exports.literal("recording"), external_exports.literal("stopping"), external_exports.literal("stopped")]).readonly(),
  "startedAt": external_exports.number().readonly(),
  "segments": external_exports.number().readonly(),
  "stopReason": external_exports.union([external_exports.literal("user"), external_exports.literal("error"), external_exports.literal("session-closed")]).readonly().optional(),
  "error": external_exports.string().readonly().optional()
});
var _deepseek_ai_dsh_api_meeting_controller_meeting_voiceEnrolled_result$schema$value;
var _deepseek_ai_dsh_api_meeting_controller_meeting_voiceEnrolled_result$schema = () => _deepseek_ai_dsh_api_meeting_controller_meeting_voiceEnrolled_result$schema$value ??= external_exports.boolean();
var TYPERT_REMOTE = {
  package: "dsh-meeting-mode",
  descriptors: [
    {
      id: "dsh-meeting-mode#meeting/assistantMode",
      service: "meetingController",
      namespace: "meeting",
      method: "assistantMode",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_parameter_0$schema
          }
        },
        {
          name: "mode",
          wire: "mode",
          source: "json",
          codec: {
            mode: "strict",
            typeSymbol: "dsh-meeting-mode#meeting/assistantMode:mode",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_parameter_1$schema
          }
        }
      ],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode#meeting/assistantMode:result",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_assistantMode_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 316, "column": 3 }
    },
    {
      id: "dsh-meeting-mode#meeting/createMeetingDirectory",
      service: "meetingController",
      namespace: "meeting",
      method: "createMeetingDirectory",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode#meeting/createMeetingDirectory:result",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_createMeetingDirectory_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 249, "column": 9 }
    },
    {
      id: "dsh-meeting-mode#meeting/enrollVoice",
      service: "meetingController",
      namespace: "meeting",
      method: "enrollVoice",
      invocation: { kind: "direct" },
      parameters: [
        {
          name: "request",
          wire: "request",
          source: "json",
          codec: {
            mode: "strict",
            typeSymbol: "dsh-meeting-mode/types#EnrollVoiceRequest",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_enrollVoice_parameter_0$schema
          }
        }
      ],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode#meeting/enrollVoice:result",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_enrollVoice_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 212, "column": 9 }
    },
    {
      id: "dsh-meeting-mode#meeting/environment",
      service: "meetingController",
      namespace: "meeting",
      method: "environment",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode/types#MeetingEnvironment",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_environment_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 276, "column": 3 }
    },
    {
      id: "dsh-meeting-mode#meeting/follow",
      service: "meetingController",
      namespace: "meeting",
      method: "follow",
      mode: "stream",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_follow_parameter_0$schema
          }
        }
      ],
      cancellation: { parameter: "signal" },
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode/types#MeetingFrame",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_follow_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 470, "column": 3 }
    },
    {
      id: "dsh-meeting-mode#meeting/followAssistant",
      service: "meetingController",
      namespace: "meeting",
      method: "followAssistant",
      mode: "stream",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_parameter_0$schema
          }
        },
        {
          name: "active",
          wire: "active",
          source: "json",
          codec: {
            mode: "strict",
            typeSymbol: "dsh-meeting-mode#meeting/followAssistant:active",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_parameter_1$schema
          }
        }
      ],
      cancellation: { parameter: "signal" },
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode/types#AssistantSnapshot",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_followAssistant_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 294, "column": 3 }
    },
    {
      id: "dsh-meeting-mode#meeting/recordings",
      service: "meetingController",
      namespace: "meeting",
      method: "recordings",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_recordings_parameter_0$schema
          }
        }
      ],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode#meeting/recordings:result",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_recordings_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 259, "column": 9 }
    },
    {
      id: "dsh-meeting-mode#meeting/refreshAssistantNote",
      service: "meetingController",
      namespace: "meeting",
      method: "refreshAssistantNote",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_refreshAssistantNote_parameter_0$schema
          }
        }
      ],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode#meeting/refreshAssistantNote:result",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_refreshAssistantNote_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 338, "column": 3 }
    },
    {
      id: "dsh-meeting-mode#meeting/saveAssistantNote",
      service: "meetingController",
      namespace: "meeting",
      method: "saveAssistantNote",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_parameter_0$schema
          }
        },
        {
          name: "text",
          wire: "text",
          source: "json",
          codec: {
            mode: "strict",
            typeSymbol: "dsh-meeting-mode#meeting/saveAssistantNote:text",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_parameter_1$schema
          }
        }
      ],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode#meeting/saveAssistantNote:result",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_saveAssistantNote_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 327, "column": 3 }
    },
    {
      id: "dsh-meeting-mode#meeting/selectAssistantModel",
      service: "meetingController",
      namespace: "meeting",
      method: "selectAssistantModel",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_parameter_0$schema
          }
        },
        {
          name: "selection",
          wire: "selection",
          source: "json",
          codec: {
            mode: "strict",
            typeSymbol: "dsh-meeting-mode#meeting/selectAssistantModel:selection",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_parameter_1$schema
          }
        }
      ],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode#meeting/selectAssistantModel:result",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_selectAssistantModel_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 305, "column": 9 }
    },
    {
      id: "dsh-meeting-mode#meeting/start",
      service: "meetingController",
      namespace: "meeting",
      method: "start",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_start_parameter_0$schema
          }
        },
        {
          name: "request",
          wire: "request",
          source: "json",
          codec: {
            mode: "strict",
            typeSymbol: "dsh-meeting-mode/types#MeetingStartRequest",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_start_parameter_1$schema
          }
        }
      ],
      cancellation: { parameter: "signal" },
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode/types#MeetingInfo",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_start_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 351, "column": 9 }
    },
    {
      id: "dsh-meeting-mode#meeting/stop",
      service: "meetingController",
      namespace: "meeting",
      method: "stop",
      invocation: { kind: "direct" },
      scope: {
        context: "agent",
        wire: "agentId"
      },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            mode: "strict",
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_stop_parameter_0$schema
          }
        },
        {
          name: "meetingId",
          wire: "meetingId",
          source: "json",
          codec: {
            mode: "strict",
            typeSymbol: "dsh-meeting-mode/types#MeetingId",
            create: _deepseek_ai_dsh_api_meeting_controller_meeting_stop_parameter_1$schema
          }
        }
      ],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode/types#MeetingInfo",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_stop_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 454, "column": 9 }
    },
    {
      id: "dsh-meeting-mode#meeting/voiceEnrolled",
      service: "meetingController",
      namespace: "meeting",
      method: "voiceEnrolled",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-meeting-mode#meeting/voiceEnrolled:result",
        create: _deepseek_ai_dsh_api_meeting_controller_meeting_voiceEnrolled_result$schema
      },
      sourceLocation: { "file": "packages/api/meeting-controller/src/index.ts", "line": 235, "column": 9 }
    }
  ]
};
var remote_default = TYPERT_REMOTE;

// packages/meeting-controller/src/usage-types.ts
var usageKinds = ["chat", "assist", "summary", "correction", "recognition", "refine", "tool"];

// mode/src/remote-extras.ts
function withTextTest(face) {
  const key = face.descriptors ? "descriptors" : "invocations";
  const items = face[key];
  const seed = items.find((item) => item.method === "saveAssistantNote");
  if (!seed) throw new Error("Meeting Note invocation is unavailable");
  const test = {
    ...seed,
    id: "dsh-meeting-mode#meeting/testAssistantQuestion",
    method: "testAssistantQuestion",
    parameters: [seed.parameters[0], { ...seed.parameters[1], codec: { mode: "strict", typeSymbol: "dsh-meeting-mode#meeting/testAssistantQuestion:text", create: () => external_exports.string().min(1).max(4e3) } }],
    result: { mode: "strict", typeSymbol: "dsh-meeting-mode#meeting/testAssistantQuestion:result", create: () => external_exports.void() },
    sourceLocation: { file: "packages/meeting-controller/src/index.ts", line: 345, column: 3 }
  };
  const refine2 = {
    ...seed,
    id: "dsh-meeting-mode#meeting/refineMeeting",
    method: "refineMeeting",
    parameters: [seed.parameters[0], { ...seed.parameters[1], codec: { mode: "strict", typeSymbol: "dsh-meeting-mode#meeting/refineMeeting:meetingId", create: () => external_exports.union([external_exports.string().min(1).max(128), external_exports.object({ meetingId: external_exports.string().min(1).max(128), provider: external_exports.string().min(1).max(128).optional() })]) } }],
    result: { mode: "strict", typeSymbol: "dsh-meeting-mode#meeting/refineMeeting:result", create: () => external_exports.void() },
    sourceLocation: { file: "packages/meeting-controller/src/index.ts", line: 1, column: 3 }
  };
  const recordingMethods = ["deleteRecording", "generateMeetingSummary"].map((method) => ({
    ...seed,
    id: `dsh-meeting-mode#meeting/${method}`,
    method,
    parameters: [seed.parameters[0], {
      ...seed.parameters[1],
      name: "meetingId",
      wire: "meetingId",
      codec: { mode: "strict", typeSymbol: `dsh-meeting-mode#meeting/${method}:meetingId`, create: () => external_exports.string().min(1).max(128) }
    }],
    result: { mode: "strict", typeSymbol: `dsh-meeting-mode#meeting/${method}:result`, create: () => external_exports.void() }
  }));
  const language = external_exports.string().refine(isSpeechLanguage);
  const extended = (item) => {
    switch (item.method) {
      case "followAssistant":
        return {
          ...item,
          result: { ...item.result, create: () => item.result.create().extend({ contextSources: external_exports.number().optional(), replyPreferences: external_exports.object({ maxSentences: external_exports.number(), maxWords: external_exports.number(), simpleLanguage: external_exports.boolean(), tone: external_exports.enum(["business", "technical"]), language: external_exports.enum(["caller", "English", "Chinese"]) }).optional() }) }
        };
      case "environment":
        return {
          ...item,
          result: { ...item.result, create: () => item.result.create().extend({
            providers: external_exports.array(external_exports.object({
              id: external_exports.string(),
              label: external_exports.string(),
              fileLabel: external_exports.string().optional(),
              credentialRef: external_exports.string(),
              languages: external_exports.array(language).readonly().optional(),
              fileLanguages: external_exports.array(language).readonly().optional()
            })).readonly(),
            refineProvider: external_exports.string().optional()
          }) }
        };
      case "enrollVoice":
        return {
          ...item,
          parameters: item.parameters.map((parameter) => ({
            ...parameter,
            codec: { ...parameter.codec, create: () => parameter.codec.create().extend({ language: external_exports.enum(["zh", "en"]).optional() }) }
          }))
        };
      case "start":
        return {
          ...item,
          parameters: item.parameters.map((parameter, index) => index !== 1 ? parameter : {
            ...parameter,
            codec: { ...parameter.codec, create: () => parameter.codec.create().extend({
              language: language.optional(),
              refineProvider: external_exports.string().min(1).max(128).nullable().optional()
            }) }
          })
        };
      default:
        return item;
    }
  };
  const environment = items.find((item) => item.method === "environment");
  const enroll = items.find((item) => item.method === "enrollVoice");
  if (!environment || !enroll) throw new Error("Meeting environment or voice enrollment invocation is unavailable");
  const termSchema = external_exports.object({ term: external_exports.string(), heardAs: external_exports.array(external_exports.string()).readonly(), status: external_exports.enum(["candidate", "confirmed"]), source: external_exports.enum(["auto", "user"]), meetings: external_exports.number(), updatedAt: external_exports.string() });
  const usageTotal = external_exports.object({
    usd: external_exports.number().nonnegative(),
    cny: external_exports.number().nonnegative(),
    calls: external_exports.number().int().nonnegative(),
    unpriced: external_exports.number().int().nonnegative(),
    pending: external_exports.number().int().nonnegative(),
    inputTokens: external_exports.number().nonnegative(),
    outputTokens: external_exports.number().nonnegative(),
    audioMs: external_exports.number().nonnegative()
  });
  const usageBreakdown = external_exports.array(usageTotal.extend({ kind: external_exports.enum(usageKinds) }));
  const addedMethod = (method, line, parameter, result) => ({
    ...parameter === void 0 ? environment : enroll,
    id: `dsh-meeting-mode#meeting/${method}`,
    method,
    parameters: parameter === void 0 ? [] : [{ ...enroll.parameters[0], codec: { mode: "strict", typeSymbol: `dsh-meeting-mode#meeting/${method}:request`, create: parameter } }],
    result: { mode: "strict", typeSymbol: `dsh-meeting-mode#meeting/${method}:result`, create: result },
    sourceLocation: { file: "packages/meeting-controller/src/index.ts", line, column: 3 }
  });
  const added = [
    addedMethod("listVocabulary", 2, void 0, () => external_exports.array(termSchema).readonly()),
    addedMethod("saveVocabularyTerm", 3, () => external_exports.object({ term: external_exports.string().min(1).max(80), heardAs: external_exports.array(external_exports.string().max(80)).max(20).optional(), status: external_exports.enum(["candidate", "confirmed"]) }), () => external_exports.void()),
    addedMethod("deleteVocabularyTerm", 4, () => external_exports.string().min(1).max(80), () => external_exports.void()),
    addedMethod("deleteMeeting", 5, () => external_exports.string().min(1).max(128), () => external_exports.void()),
    addedMethod("deletedMeetings", 6, void 0, () => external_exports.array(external_exports.string()).readonly()),
    addedMethod("voiceprintStatus", 7, void 0, () => external_exports.object({ legacy: external_exports.boolean(), zh: external_exports.boolean(), en: external_exports.boolean() })),
    addedMethod("meetingUsage", 8, () => external_exports.string().min(1).max(128).nullable(), () => external_exports.object({
      current: usageTotal.nullable(),
      overall: usageTotal,
      breakdown: usageBreakdown,
      overallBreakdown: usageBreakdown,
      incomplete: external_exports.boolean()
    }))
  ];
  return { ...face, [key]: [...items.map(extended), test, refine2, ...recordingMethods, ...added] };
}

// mode/src/remote-face.ts
var TYPERT_REMOTE2 = withTextTest(remote_default);
var remote_face_default = TYPERT_REMOTE2;

// mode/src/UsageView.tsx
var import_react13 = require("react");
var import_jsx_runtime15 = require("react/jsx-runtime");
var zhUsage = {
  usageTitle: "\u7528\u91CF\u4E0E\u8D39\u7528",
  usageCurrent: "\u672C\u6B21\u4F1A\u8BAE",
  usageOverall: "\u4F1A\u8BAE\u6A21\u5F0F\u7D2F\u8BA1",
  usageEstimate: "\u6309\u516C\u5F00\u8D39\u7387\u4F30\u7B97 \xB7 \u81EA\u542F\u7528\u7EDF\u8BA1\u8D77",
  usageDetails: "\u516C\u5F00\u8D39\u7387\u4F30\u7B97\u3002DeepSeek \u6309\u9AD8\u5CF0\u8D39\u7387\uFF0C\u8BED\u97F3\u6309\u6240\u9009\u670D\u52A1\u7684\u6807\u51C6\u8D39\u7387\u3002\u4F18\u60E0\u3001\u8D60\u9001\u989D\u5EA6\u548C\u670D\u52A1\u5546\u8D26\u5355\u53EF\u80FD\u4E0D\u540C\u3002",
  usagePending: "\u8FDB\u884C\u4E2D {count} \u6B21",
  usageUnpriced: "{count} \u6B21\u8D39\u7528\u672A\u77E5",
  usageUnavailable: "\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\u7528\u91CF",
  usageLoading: "\u6B63\u5728\u8BFB\u53D6\u7528\u91CF\u2026",
  usageIncomplete: "\u90E8\u5206\u7528\u91CF\u8BB0\u5F55\u65E0\u6CD5\u8BFB\u53D6\u6216\u4FDD\u5B58\u3002",
  usageEmpty: "\u5F53\u524D\u8FD8\u6CA1\u6709 API \u6216\u5DE5\u5177\u8C03\u7528\u3002",
  usageCalls: "{count} \u6B21",
  usageTokens: "\u8F93\u5165 {input} \xB7 \u8F93\u51FA {output} tokens",
  usageTime: "{minutes} \u5206 {seconds} \u79D2",
  usage_chat: "\u5BF9\u8BDD\u4E0E\u5B50\u4EFB\u52A1",
  usage_assist: "\u534F\u52A9",
  usage_summary: "\u603B\u7ED3",
  usage_correction: "\u8F6C\u5199\u6587\u672C\u6821\u6B63",
  usage_recognition: "\u5B9E\u65F6\u8BC6\u522B",
  usage_refine: "\u5F55\u97F3\u6821\u51C6",
  usage_tool: "\u5DE5\u5177\u8C03\u7528"
};
var enUsage = {
  usageTitle: "Usage and cost",
  usageCurrent: "This meeting",
  usageOverall: "Meeting mode total",
  usageEstimate: "List price estimate \xB7 since metering began",
  usageDetails: "Estimates use published rates. DeepSeek uses peak rates and speech uses standard rates. Discounts, credits and provider bills may differ.",
  usagePending: "{count} in progress",
  usageUnpriced: "{count} with unknown costs",
  usageUnavailable: "Usage is temporarily unavailable",
  usageLoading: "Loading usage\u2026",
  usageIncomplete: "Some usage could not be read or saved.",
  usageEmpty: "No API or tool usage recorded yet.",
  usageCalls: "{count} calls",
  usageTokens: "{input} input \xB7 {output} output tokens",
  usageTime: "{minutes} min {seconds} sec",
  usage_chat: "Chat and subtasks",
  usage_assist: "Assist",
  usage_summary: "Summary",
  usage_correction: "Transcript correction",
  usage_recognition: "Live recognition",
  usage_refine: "Recording calibration",
  usage_tool: "Tool calls"
};
function useMeetingUsage(read2, id, active) {
  const [state, setState] = (0, import_react13.useState)();
  (0, import_react13.useEffect)(() => {
    if (!active) return;
    let done = false;
    let timer;
    async function refresh() {
      try {
        const report = await read2(id);
        if (!done) setState({ id, report });
      } catch {
        if (!done) setState((prior) => ({ id, report: prior?.id === id ? prior.report : void 0, failed: true }));
      } finally {
        if (!done) timer = setTimeout(refresh, 2500);
      }
    }
    void refresh();
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, [read2, id, active]);
  return state?.id === id ? state : void 0;
}
function money(usage) {
  const format = (amount, symbol2) => amount > 0 && amount < 1e-4 ? `<${symbol2}0.0001` : symbol2 + new Intl.NumberFormat(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(amount);
  const known = [
    ...usage.cny > 0 ? [format(usage.cny, "\xA5")] : [],
    ...usage.usd > 0 ? [format(usage.usd, "US$")] : []
  ];
  if (known.length > 0) return known.join(" \xB7 ");
  if (usage.unpriced || usage.pending) return "\u2014";
  return "\xA50.00";
}
function Cost({ total, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "meeting-usage-cost", children: [
    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("strong", { children: total ? money(total) : "\u2014" }),
    total !== null && total !== void 0 && (total.unpriced > 0 || total.pending > 0) && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("small", { children: [
      ...total.unpriced > 0 ? [t("usageUnpriced", { count: total.unpriced })] : [],
      ...total.pending > 0 ? [t("usagePending", { count: total.pending })] : []
    ].join(" \xB7 ") })
  ] });
}
function Breakdown({ title, total, rows, t }) {
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("details", { className: "meeting-usage-breakdown", children: [
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("summary", { children: [
      title,
      " \xB7 ",
      t("usageCalls", { count: total.calls })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("dl", { children: rows.map((row) => {
      const seconds = Math.round(row.audioMs / 1e3);
      return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("dt", { children: [
          t(`usage_${row.kind}`),
          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("small", { children: [
            t("usageCalls", { count: row.calls }),
            ...row.kind === "recognition" || row.kind === "refine" ? [t("usageTime", { minutes: Math.floor(seconds / 60), seconds: seconds % 60 })] : [],
            ...row.inputTokens || row.outputTokens ? [t("usageTokens", { input: row.inputTokens.toLocaleString(), output: row.outputTokens.toLocaleString() })] : []
          ].join(" \xB7 ") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("dd", { children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Cost, { total: row, t }) })
      ] }, row.kind);
    }) })
  ] });
}
function UsageView({ state, detail, t }) {
  const report = state?.report;
  const notes = state?.failed ? t("usageUnavailable") : report?.incomplete ? t("usageIncomplete") : void 0;
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("section", { className: "meeting-usage", "data-detail": detail === true, "aria-label": t("usageTitle"), children: [
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "meeting-usage-title", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("strong", { children: t("usageTitle") }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { title: t("usageDetails"), children: t("usageEstimate") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("dl", { className: "meeting-usage-totals", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("dt", { children: t("usageCurrent") }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("dd", { children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Cost, { total: report?.current, t }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("dt", { children: t("usageOverall") }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("dd", { children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Cost, { total: report?.overall, t }) })
      ] })
    ] }),
    notes !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { role: "status", children: notes }),
    report === void 0 && !state?.failed && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { role: "status", children: t("usageLoading") }),
    detail && report && report.breakdown.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { children: t("usageEmpty") }),
    detail && report?.current && report.breakdown.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Breakdown, { title: t("usageCurrent"), total: report.current, rows: report.breakdown, t }),
    detail && report && report.overallBreakdown.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Breakdown, { title: t("usageOverall"), total: report.overall, rows: report.overallBreakdown, t })
  ] });
}

// mode/src/client.tsx
var import_jsx_runtime16 = require("react/jsx-runtime");
var name = "dsh-meeting-mode";
var inject = ["slots", "layout", "locale", "sessions", "uiSession", "uiConversation", "uiWorkspace", "remote", "remote.credentials", "remote.session"];
var PANEL = "meeting";
var NS2 = "meeting-shell";
var MEETING_TABS = ["summary", "chat", "assist", "meeting", "trajectory"];
var SHELL_TABS = [...MEETING_TABS, "vocabulary"];
var zh2 = { title: "\u4F1A\u8BAE\u6A21\u5F0F", newMeeting: "\u65B0\u5EFA\u4F1A\u8BAE", list: "\u4F1A\u8BAE\u5DE5\u4F5C\u533A", return: "\u8FD4\u56DE DSH", empty: "\u65B0\u5EFA\u4E00\u573A\u4F1A\u8BAE\uFF0C\u6216\u4ECE\u5DE6\u4FA7\u9009\u62E9\u5DF2\u6709\u4F1A\u8BAE\u3002", unnamed: "\u672A\u547D\u540D\u4F1A\u8BAE", chat: "\u5BF9\u8BDD", assist: "\u534F\u52A9", meeting: "\u4F1A\u8BAE", trajectory: "\u8F68\u8FF9", controls: "\u4F1A\u8BAE\u63A7\u5236", loading: "\u6B63\u5728\u6253\u5F00\u4F1A\u8BAE\u2026", retry: "\u91CD\u8BD5", search: "\u641C\u7D22\u4F1A\u8BAE", hide: "\u6536\u8D77", resizeList: "\u8C03\u6574\u4F1A\u8BAE\u5217\u8868\u5BBD\u5EA6", resizeControls: "\u8C03\u6574\u4F1A\u8BAE\u63A7\u5236\u5BBD\u5EA6", remove: "\u5220\u9664\u4F1A\u8BAE", removeConfirm: "\u5220\u9664\u8FD9\u573A\u4F1A\u8BAE\uFF1F\u8F6C\u5199\u548C\u5F55\u97F3\u4F1A\u4E00\u8D77\u79FB\u9664\uFF0C30 \u5929\u540E\u5F7B\u5E95\u6E05\u9664\u3002", removeAction: "\u5220\u9664", cancel: "\u53D6\u6D88", split: "\u4E0A\u4E0B\u5206\u5C4F", closeSplit: "\u5173\u95ED\u4E0A\u4E0B\u5206\u5C4F", lowerPane: "\u4E0B\u5C4F", emptyChat: "\u81EA\u7531\u4E0E AI \u5BF9\u8BDD", emptyTrajectory: "\u5F00\u59CB\u5BF9\u8BDD\u540E\uFF0C\u6A21\u578B\u7684\u6267\u884C\u6B65\u9AA4\u4F1A\u663E\u793A\u5728\u8FD9\u91CC\u3002" };
var en2 = { title: "Meeting mode", newMeeting: "New meeting", list: "Meeting workspace", return: "Return to DSH", empty: "Create a meeting or choose one from the list.", unnamed: "Untitled meeting", chat: "Chat", assist: "Assist", meeting: "Meeting", trajectory: "Trajectory", controls: "Meeting controls", loading: "Opening meeting\u2026", retry: "Retry", search: "Search meetings", hide: "Collapse", resizeList: "Resize the meeting list", resizeControls: "Resize the meeting controls", remove: "Delete meeting", removeConfirm: "Delete this meeting? Its transcript and recordings go with it and are erased after 30 days.", removeAction: "Delete", cancel: "Cancel", split: "Split top and bottom", closeSplit: "Close split view", lowerPane: "Bottom pane", emptyChat: "Chat freely with AI", emptyTrajectory: "Model steps will appear here after the conversation begins." };
Object.assign(zh2, zhUsage, {
  vocabulary: "\u8BCD\u5178",
  resizeSplit: "\u8C03\u6574\u4E0A\u4E0B\u5206\u5C4F\u9AD8\u5EA6",
  summary: "\u603B\u7ED3",
  summaryEmpty: "\u6709\u8F6C\u5199\u7684\u4F1A\u8BAE\u7ED3\u675F\u540E\uFF0CDeepSeek \u4F1A\u81EA\u52A8\u751F\u6210\u603B\u7ED3\u3002",
  summaryLive: "\u4F1A\u8BAE\u7ED3\u675F\u540E\u4F1A\u751F\u6210\u603B\u7ED3\u3002",
  summaryPending: "DeepSeek \u6B63\u5728\u6574\u7406\u603B\u7ED3\uFF0C\u8BF7\u7A0D\u7B49\u2026",
  summaryNoTranscript: "\u8FD9\u6BB5\u5F55\u97F3\u6CA1\u6709\u53EF\u603B\u7ED3\u7684\u8F6C\u5199\u3002",
  summaryGenerate: "\u751F\u6210\u603B\u7ED3",
  summaryRetry: "\u91CD\u8BD5",
  summaryFailed: "\u603B\u7ED3\u751F\u6210\u5931\u8D25",
  summaryInterrupted: "\u4E0A\u6B21\u751F\u6210\u5DF2\u4E2D\u65AD",
  summarySource: "\u4F7F\u7528\u8FD9\u6BB5\u5F55\u97F3\u7684\u8F6C\u5199\u751F\u6210\u7EAA\u8981",
  summaryRecording: "\u5F55\u97F3\u65F6\u95F4"
});
Object.assign(en2, enUsage, {
  vocabulary: "Dictionary",
  resizeSplit: "Resize the split panes",
  summary: "Summary",
  summaryEmpty: "DeepSeek summarizes meetings with transcripts after they end.",
  summaryLive: "The summary will be generated after the meeting ends.",
  summaryPending: "DeepSeek is preparing the summary. Please wait\u2026",
  summaryNoTranscript: "This recording has no transcript to summarize.",
  summaryGenerate: "Generate summary",
  summaryRetry: "Retry",
  summaryFailed: "Summary failed",
  summaryInterrupted: "The previous attempt was interrupted",
  summarySource: "Create meeting notes from this recording\u2019s transcript",
  summaryRecording: "Recording time"
});
function meetingLabel(title) {
  return title?.replace(/^会议 \d{4}\/(\d{1,2})\/(\d{1,2}) (\d{1,2}:\d{2}):\d{2}$/, "\u4F1A\u8BAE $1\u6708$2\u65E5 $3");
}
function isDeletable(session) {
  return /(?:^|\/)\.dsh\/meetings\/[^/.][^/]*$/.test(session.cwd ?? "");
}
function isMeeting(session) {
  return (session.projectionValues?.meeting?.meetingCount ?? 0) > 0 || /(?:^|\/)\.dsh\/meetings(?:\/|$)/.test(session.cwd ?? "") || (session.title ?? "").startsWith("\u4F1A\u8BAE") || (session.title ?? "").startsWith("Meeting ");
}
var narrowShell = () => globalThis.matchMedia?.("(max-width:900px)").matches === true;
var launchedAsMeetingApp = () => globalThis.navigator?.standalone === true || globalThis.matchMedia?.("(display-mode: standalone)").matches === true;
function usePanel(name2, limits) {
  const [layout, setLayout] = (0, import_react14.useState)(() => readPanelLayout(name2, limits));
  const save = (0, import_react14.useCallback)((next) => {
    setLayout(next);
    writePanelLayout(name2, next);
  }, [name2]);
  return { layout, limits, setLayout, save, style: layout.width === void 0 ? void 0 : { "--meeting-panel-width": `${layout.width}px` } };
}
function PanelResizer({ panel, edge, label }) {
  const { layout, limits, setLayout, save } = panel;
  const measure = (handle) => {
    const self = edge === "start" ? handle.previousElementSibling : handle.nextElementSibling;
    return { self, main: handle.parentElement.querySelector(".meeting-main") };
  };
  const widthAt = (handle, clientX) => {
    const { self, main } = measure(handle);
    const rect = self.getBoundingClientRect();
    return clampPanelWidth(edge === "start" ? clientX - rect.left : rect.right - clientX, limits, rect.width, main.getBoundingClientRect().width);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
    "div",
    {
      className: "meeting-resizer",
      role: "separator",
      tabIndex: 0,
      "aria-orientation": "vertical",
      "aria-label": label,
      "aria-valuemin": limits.min,
      "aria-valuemax": limits.max,
      "aria-valuenow": layout.width,
      title: label,
      onPointerDown: (event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.dataset.dragging = "true";
      },
      onPointerMove: (event) => {
        if (event.currentTarget.dataset.dragging === "true") setLayout({ ...layout, width: widthAt(event.currentTarget, event.clientX) });
      },
      onPointerUp: (event) => {
        delete event.currentTarget.dataset.dragging;
        save(layout);
      },
      onPointerCancel: (event) => {
        delete event.currentTarget.dataset.dragging;
        save(layout);
      },
      onDoubleClick: () => save({ collapsed: layout.collapsed }),
      onKeyDown: (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const { self, main } = measure(event.currentTarget);
        const rect = self.getBoundingClientRect();
        const grows = event.key === "ArrowRight" === (edge === "start");
        save({ ...layout, width: clampPanelWidth(rect.width + (grows ? 16 : -16), limits, rect.width, main.getBoundingClientRect().width) });
      }
    }
  );
}
function Shell({ usePanelInfo, useSessions, acquire, create, removeMeeting, listRemoved, leave, vocabulary, loadSpeechEnvironment, loadUsage, credentials, meetingCopy, renderSlot, SessionProvider, t }) {
  const panel = usePanelInfo((value) => value);
  const catalog = useSessions((value) => value);
  const [selected, setSelected] = (0, import_react14.useState)(null);
  const [navOpen, setNavOpen] = (0, import_react14.useState)(false);
  const navPanel = usePanel("nav", NAV_LIMITS);
  const controlsPanel = usePanel("controls", CONTROLS_LIMITS);
  const [controlsOpen, setControlsOpen] = (0, import_react14.useState)(false);
  const [setup, setSetup] = (0, import_react14.useState)(null);
  const [{ tab, lower, split }, setPanes] = (0, import_react14.useState)({ tab: "meeting", lower: "chat", split: false });
  const id = (0, import_react14.useId)();
  const [ready, setReady] = (0, import_react14.useState)(null);
  const [error51, setError] = (0, import_react14.useState)("");
  const [pending, setPending] = (0, import_react14.useState)(false);
  const [query, setQuery] = (0, import_react14.useState)("");
  const [retry, setRetry] = (0, import_react14.useState)(0);
  const [removed, setRemoved] = (0, import_react14.useState)(() => /* @__PURE__ */ new Set());
  const [confirming, setConfirming] = (0, import_react14.useState)(null);
  const [removeError, setRemoveError] = (0, import_react14.useState)("");
  (0, import_react14.useEffect)(() => {
    if (panel.activePanelId !== PANEL) return;
    let live = true;
    listRemoved().then((ids) => {
      if (live) setRemoved(new Set(ids));
    }, (error52) => {
      if (live) setRemoveError(error52.message ?? String(error52));
    });
    return () => {
      live = false;
    };
  }, [panel.activePanelId, listRemoved]);
  const active = panel.activePanelId === PANEL;
  const speechServices = useSpeechServices(loadSpeechEnvironment, credentials, active);
  const openSpeechSetup = (0, import_react14.useCallback)((kind = "recognition", providerId) => {
    setSetup({ kind, ...providerId === void 0 ? {} : { providerId } });
  }, []);
  const shellRef = (0, import_react14.useRef)(null);
  (0, import_react14.useEffect)(() => {
    if (!active || !shellRef.current) return;
    const overlay = shellRef.current.closest("[data-shell-overlay]");
    if (!overlay) return;
    const siblings = [...overlay.parentElement.children].filter((node) => node !== overlay);
    const prior = siblings.map((node) => node.inert);
    siblings.forEach((node) => {
      node.inert = true;
    });
    return () => siblings.forEach((node, index) => {
      node.inert = prior[index];
    });
  }, [active]);
  const rows = catalog.ids.map((id2) => catalog.byId[id2]).filter((row) => row && isMeeting(row) && !removed.has(row.id)).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  const current = selected !== null && !removed.has(selected) ? selected : rows[0]?.id ?? null;
  const usage = useMeetingUsage(loadUsage, current, active);
  const canSplit = ready !== null && (tab === "meeting" || tab === "assist");
  const splitVisible = canSplit && split;
  (0, import_react14.useEffect)(() => {
    if (!active || !current) {
      setReady(null);
      return;
    }
    let live = true;
    setReady(null);
    setError("");
    const reference = acquire(current);
    reference.ready.then(() => {
      if (live) setReady(reference);
    }, (error52) => {
      if (live) setError(error52.message ?? String(error52));
    });
    return () => {
      live = false;
      reference.release();
    };
  }, [active, current, retry, acquire]);
  if (!active) return null;
  async function newMeeting() {
    setPending(true);
    setError("");
    setNavOpen(false);
    try {
      setSelected(await create());
    } catch (error52) {
      setError(error52.message ?? String(error52));
    } finally {
      setPending(false);
    }
  }
  async function confirmRemove(id2) {
    setPending(true);
    setRemoveError("");
    try {
      await removeMeeting(id2);
      setRemoved((prior) => new Set(prior).add(id2));
      setConfirming(null);
    } catch (error52) {
      setRemoveError(error52.message ?? String(error52));
    } finally {
      setPending(false);
    }
  }
  function selectTab(next) {
    setPanes((current2) => {
      const splitTab = next === "meeting" || next === "assist";
      const priorSplitTab = current2.tab === "meeting" || current2.tab === "assist";
      const lower2 = splitTab && next === current2.lower ? current2.split && priorSplitTab ? current2.tab : "chat" : current2.lower;
      return { ...current2, tab: next, lower: lower2 };
    });
  }
  const selectLower = (view) => setPanes((current2) => ({ ...current2, lower: view }));
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { ref: shellRef, "data-meeting-shell": "on", "data-nav-open": navOpen, "data-nav-collapsed": navPanel.layout.collapsed, className: "meeting-shell", children: [
    /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { className: "meeting-list-toggle", "aria-label": t("list"), "aria-expanded": narrowShell() ? navOpen : !navPanel.layout.collapsed, onClick: () => {
      if (narrowShell()) setNavOpen(!navOpen);
      else navPanel.save({ ...navPanel.layout, collapsed: false });
    }, children: "\u2630" }),
    /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("aside", { className: "meeting-nav", style: navPanel.style, children: [
      /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { "data-window-drag": true, className: "meeting-brand", children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(MeetingIcon, {}),
        t("title"),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { className: "meeting-nav-close", onClick: () => {
          if (narrowShell()) setNavOpen(false);
          else navPanel.save({ ...navPanel.layout, collapsed: true });
        }, children: t("hide") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { className: "meeting-primary", onClick: newMeeting, disabled: pending, children: t("newMeeting") }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("h2", { children: t("list") }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("input", { "aria-label": t("search"), placeholder: t("search"), value: query, onChange: (event) => setQuery(event.target.value) }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "meeting-list", children: rows.filter((row) => (row.title ?? "").toLowerCase().includes(query.toLowerCase())).map((row) => /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "meeting-row", "data-selected": current === row.id, children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { className: "meeting-row-open", "data-selected": current === row.id, onClick: () => {
          setSelected(row.id);
          setNavOpen(false);
        }, children: meetingLabel(row.title) || t("unnamed") }),
        isDeletable(row) && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { className: "meeting-row-remove", "aria-label": t("remove"), title: t("remove"), onClick: () => {
          setRemoveError("");
          setConfirming(row.id);
        }, children: "\xD7" }),
        confirming === row.id && /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "meeting-row-confirm", role: "alertdialog", "aria-label": t("remove"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { children: t("removeConfirm") }),
          removeError && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { role: "alert", children: removeError }),
          /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { disabled: pending, onClick: () => setConfirming(null), children: t("cancel") }),
            /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { className: "meeting-row-confirm-delete", disabled: pending, onClick: () => confirmRemove(row.id), children: t("removeAction") })
          ] })
        ] })
      ] }, row.id)) }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { className: "meeting-return", onClick: leave, children: t("return") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(PanelResizer, { panel: navPanel, edge: "start", label: t("resizeList") }),
    /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("section", { className: "meeting-main", "aria-label": tab === "vocabulary" ? t("title") : meetingLabel(catalog.byId[current]?.title) || t("title"), children: [
      /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("header", { className: "meeting-toolbar", "data-window-drag": true, children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("nav", { role: "tablist", "aria-label": t("title"), children: SHELL_TABS.map((view) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", id: `${id}-${view}-tab`, role: "tab", "aria-selected": tab === view, "aria-controls": tab === view ? `${id}-${view}` : void 0, disabled: !ready && view !== "vocabulary", onClick: () => selectTab(view), children: t(view) }, view)) }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", className: "meeting-controls-toggle", "aria-expanded": narrowShell() ? controlsOpen : !controlsPanel.layout.collapsed, onClick: () => {
          if (narrowShell()) setControlsOpen(!controlsOpen);
          else controlsPanel.save({ ...controlsPanel.layout, collapsed: false });
        }, children: t("controls") }),
        canSplit && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", className: "meeting-split-toggle", "aria-label": t("split"), "aria-pressed": splitVisible, title: t(splitVisible ? "closeSplit" : "split"), onClick: () => setPanes((current2) => ({ ...current2, split: !current2.split })), children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(import_dsh_client_ui_primitives8.IconCompareSplitOutlineRegular, { size: 18 }) })
      ] }),
      tab === "vocabulary" ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "meeting-panes", children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("section", { id: `${id}-vocabulary`, role: "tabpanel", "aria-labelledby": `${id}-vocabulary-tab`, className: "meeting-content", "data-view": "vocabulary", children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(VocabularyView, { vocabulary, t: meetingCopy }) }) }) : ready ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(SessionProvider, { session: ready, children: renderSlot("meeting.shell.body", { tab, lower, splitVisible, selectLower, id, refineProvider: speechServices.refineId, openSpeechSetup, usage }) }) : /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("section", { id: `${id}-${tab}`, role: "tabpanel", "aria-labelledby": `${id}-${tab}-tab`, className: "meeting-empty", children: error51 ? /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(import_jsx_runtime16.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { role: "alert", children: error51 }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { onClick: () => setRetry((value) => value + 1), children: t("retry") })
      ] }) : current ? t("loading") : t("empty") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(PanelResizer, { panel: controlsPanel, edge: "end", label: t("resizeControls") }),
    /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("aside", { className: "meeting-controls", "data-open": controlsOpen, "data-collapsed": controlsPanel.layout.collapsed, style: controlsPanel.style, children: [
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { className: "meeting-controls-close", onClick: () => {
        if (narrowShell()) setControlsOpen(false);
        else controlsPanel.save({ ...controlsPanel.layout, collapsed: true });
      }, children: t("hide") }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("h2", { children: t("controls") }),
      ready ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(SessionProvider, { session: ready, children: renderSlot("meeting.shell.controls", { speechServices, openSpeechSetup }) }) : /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { "data-meeting-tab": true, className: "meeting-speech-empty", children: [
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(SpeechServicePickers, { services: speechServices, openSetup: openSpeechSetup, t: meetingCopy }),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", className: "meeting-primary", onClick: () => openSpeechSetup(), children: meetingCopy("speechManageKeys") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(UsageView, { state: usage, t })
    ] }),
    setup && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(SpeechSetup, { services: speechServices, selection: setup, close: () => setSetup(null), t: meetingCopy })
  ] });
}
function SummaryView({ useTranscript, generate, t, meetingCopy }) {
  const { meetings } = useTranscript((value) => value);
  const labels = (0, import_react14.useMemo)(() => ({
    code: { copyLabel: meetingCopy("assistCodeCopy"), copiedLabel: meetingCopy("assistCodeCopied") },
    footnotes: meetingCopy("assistFootnotes")
  }), [meetingCopy]);
  const [selected, setSelected] = (0, import_react14.useState)(null);
  const [requested, setRequested] = (0, import_react14.useState)(null);
  const [error51, setError] = (0, import_react14.useState)(null);
  const hasTranscript = (meeting2) => meeting2.segments.some((segment) => segment.text.trim());
  const latest = meetings.at(-1);
  const meeting = meetings.find((item) => item.meetingId === selected) ?? (latest?.stoppedAt === void 0 ? latest : meetings.findLast(hasTranscript) ?? latest);
  const summary = meeting?.summary;
  const pending = requested && meetings.some((item) => item.meetingId === requested.meetingId && item.summary === requested.previous) ? requested.meetingId : null;
  const requestError = error51?.meetingId === meeting?.meetingId ? error51?.message : void 0;
  const failure = requestError ?? (summary?.status === "failed" ? summary.interrupted ? t("summaryInterrupted") : summary.error : void 0);
  const generating = pending === meeting?.meetingId || summary?.status === "pending";
  const canGenerate = meeting !== void 0 && hasTranscript(meeting);
  const date5 = meeting && new Date(meeting.startedAt);
  async function request(meetingId) {
    setRequested({ meetingId, previous: summary });
    setError(null);
    try {
      await generate(meetingId);
    } catch (failure2) {
      setRequested(null);
      setError({ meetingId, message: failure2 instanceof Error ? failure2.message : String(failure2) });
    }
  }
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("section", { "aria-label": t("summary"), className: "meeting-summary", children: [
    meetings.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "meeting-summary-picker", children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("select", { "aria-label": t("summaryRecording"), value: meeting.meetingId, onChange: (event) => setSelected(event.target.value), children: meetings.map((item) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("option", { value: item.meetingId, children: new Date(item.startedAt).toLocaleString() }, item.meetingId)) }) }),
    summary?.status === "complete" ? /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("article", { className: "meeting-summary-document", children: [
      meetings.length === 1 && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("time", { dateTime: date5.toISOString(), children: date5.toLocaleString() }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(import_dsh_client_ui_primitives8.MarkdownText, { text: summary.text, streaming: false, variant: "compact", labels })
    ] }, meeting.meetingId) : /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "meeting-summary-placeholder", children: !meeting ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { children: t("summaryEmpty") }) : meeting.stoppedAt === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { children: t("summaryLive") }) : generating ? /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { role: "status", children: t("summaryPending") }) : /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(import_jsx_runtime16.Fragment, { children: [
      failure !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("p", { role: "alert", children: [
        t("summaryFailed"),
        " \xB7 ",
        failure
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { children: t(canGenerate ? "summarySource" : "summaryNoTranscript") }),
      canGenerate && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
        "button",
        {
          type: "button",
          className: "meeting-primary",
          disabled: pending !== null,
          onClick: () => {
            void request(meeting.meetingId);
          },
          children: t(failure === void 0 ? "summaryGenerate" : "summaryRetry")
        }
      )
    ] }) })
  ] });
}
function Body({ sessionId, useSessions, useTranscript, useMeetingState, useAssistant, useAssistantRecords, live, meetingCopy, renderFactorySlot, t, tab, lower, splitVisible, selectLower, id, refineProvider, openSpeechSetup, usage }) {
  const [splitHeight, setSplitHeight] = (0, import_react14.useState)(readSplitHeight);
  const conversationViews = (0, import_react14.useMemo)(() => {
    function Views({ renderSlot, view }) {
      const blank = useSessions((value) => value.byId[sessionId]?.blank ?? true);
      const content = renderSlot("conversation.session", { view });
      if (view === "trajectory" && !blank) return content;
      return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "meeting-owned-view", children: [
        content,
        blank && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("div", { className: "meeting-chat-empty", children: t(view === "chat" ? "emptyChat" : "emptyTrajectory") })
      ] });
    }
    return {
      chat: (props) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(Views, { ...props, view: "chat" }),
      trajectory: (props) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(Views, { ...props, view: "trajectory" })
    };
  }, [sessionId, useSessions, t]);
  function paneContent(view) {
    switch (view) {
      case "summary":
        return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(SummaryView, { useTranscript, generate: live.generateSummary, t, meetingCopy }, sessionId);
      case "meeting":
        return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(MeetingView2, { useTranscript, useMeetingState, onRefine: (meetingId) => {
          if (refineProvider) live.refine(meetingId, refineProvider);
          else openSpeechSetup("refine");
        }, recordings: live.recordings, t: meetingCopy });
      case "assist":
        return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(AssistView, { useTranscript, useAssistant, useAssistantRecords, live, t: meetingCopy });
      case "chat":
      case "trajectory":
        return renderFactorySlot("conversation.content", { variant: "embedded", phase: "active", hero: false }, { slots: { views: conversationViews[view] } });
    }
  }
  function renderPane(view, position) {
    const top = position === "top";
    return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(
      "section",
      {
        id: `${id}-${view}`,
        className: "meeting-content",
        "data-view": view,
        "data-pane": position,
        role: top ? "tabpanel" : void 0,
        "aria-labelledby": top ? `${id}-${view}-tab` : void 0,
        "aria-label": top ? void 0 : t(view),
        children: [
          view === "trajectory" && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(UsageView, { state: usage, detail: true, t }),
          paneContent(view)
        ]
      },
      view
    );
  }
  const splitStyle = { "--meeting-split-top": `${splitHeight}fr`, "--meeting-split-bottom": `${100 - splitHeight}fr` };
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "meeting-panes", "data-split": splitVisible, style: splitVisible ? splitStyle : void 0, children: [
    renderPane(tab, "top"),
    splitVisible && /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { className: "meeting-split-picker", children: [
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
        SplitDivider,
        {
          label: t("resizeSplit"),
          controls: `${id}-${tab}`,
          value: splitHeight,
          resize: setSplitHeight,
          save: (percent) => {
            setSplitHeight(percent);
            writeSplitHeight(percent);
          }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("label", { children: [
        t("lowerPane"),
        /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("select", { value: lower, onChange: (event) => {
          const view = MEETING_TABS.find((value) => value === event.currentTarget.value && value !== tab);
          if (view !== void 0) selectLower(view);
        }, children: MEETING_TABS.filter((view) => view !== tab).map((view) => /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("option", { value: view, children: t(view) }, view)) })
      ] })
    ] }),
    splitVisible && renderPane(lower, "bottom")
  ] });
}
async function apply3(ctx) {
  try {
    await ctx.remote.$mount(remote_face_default);
    ctx.inject(["remote.meeting"], (ctx2) => {
      apply(ctx2);
      ctx2.inject(["meetings"], (ctx3) => {
        apply2(ctx3);
        ctx3.effect(() => ctx3.locale.register(NS2, { zh: zh2, en: en2 }), "meeting: shell locale");
        const t = ctx3.locale.bind(NS2);
        const acquire = (id) => ctx3.sessions.retain(id, { source: "controllerOperation" });
        const removeMeeting = async (id) => {
          await ctx3.uiWorkspace.archiveSession(id);
          await ctx3.meetings.deleteMeeting(id);
        };
        const listRemoved = () => ctx3.meetings.deletedMeetings();
        const loadUsage = async (id) => {
          const result = await ctx3.remote.meeting.meetingUsage(id);
          if (!result.ok) throw result.error;
          return result.value;
        };
        const loadSpeechEnvironment = async () => {
          const result = await ctx3.remote.meeting.environment();
          if (!result.ok) throw result.error;
          return result.value;
        };
        const credentials = {
          describe: async (ref) => {
            const result = await ctx3.remote.credentials.describe([ref]);
            if (!result.ok) throw result.error;
            return result.value[ref];
          },
          store: async (ref, value) => {
            const result = await ctx3.remote.credentials.set(ref, value);
            return result.ok ? void 0 : result.error.message;
          }
        };
        const create = async () => {
          const cwd = await ctx3.meetings.createMeetingDirectory();
          const id = await ctx3.sessions.create({ cwd });
          await ctx3.sessions.using(id, { source: "controllerOperation" }, async (reference) => {
            await reference.ready;
            const result = await reference.binding.session.rename(`${t("meeting")} ${new Intl.DateTimeFormat(t("meeting") === "\u4F1A\u8BAE" ? "zh-CN" : "en", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(/* @__PURE__ */ new Date())}`);
            if (!result.ok) throw new Error(result.error.message);
          });
          await ctx3.uiWorkspace.archiveSession(id);
          return id;
        };
        ctx3.effect(() => ctx3.slots.inject("sidebar.panellist", () => ctx3.slots.register({ name: "sidebar.panellist", id: PANEL, order: -1, label: () => t("title") }, MeetingIcon)), "meeting: launcher");
        ctx3.effect(() => ctx3.slots.inject("main", () => ctx3.slots.register({ name: "main", key: PANEL }, () => null)), "meeting: navigation");
        ctx3.effect(() => ctx3.slots.inject("shell.overlay", () => ctx3.slots.register({ name: "shell.overlay", id: "meeting-shell", locale: NS2, children: { "meeting.shell.body": { kind: "single", scope: "session" }, "meeting.shell.controls": { kind: "single", scope: "session" } }, inject: () => ({ acquire, create, removeMeeting, listRemoved, vocabulary: ctx3.meetings, loadSpeechEnvironment, loadUsage, credentials, meetingCopy: ctx3.locale.bind("meeting"), leave: () => ctx3.layout.selectPanel(null) }) }, Shell)), "meeting: shell");
        ctx3.effect(() => ctx3.slots.inject("meeting.shell.body", () => ctx3.slots.register({ name: "meeting.shell.body", locale: NS2, inject: (id) => {
          const binding = ctx3.sessions.binding(id);
          const target = ctx3.uiConversation.binding(binding).target("meeting");
          const transcript = { getSnapshot: () => target.getSnapshot() ?? EMPTY_MEETING_SNAPSHOT, subscribe: (listener) => target.subscribe(listener) };
          const assistant = ctx3.meetings.assistant(id);
          const meetingView = ctx3.meetings.view(id);
          const recordings = {
            list: () => meetingView.recordings(),
            url: (meetingId) => `${meetingView.recordingUrl(meetingId)}&disposition=inline`,
            downloadUrl: (meetingId) => meetingView.recordingUrl(meetingId)
          };
          let prior = assistant.state.getSnapshot().answers;
          let records = prior.map((answer) => ({ ...answer, kind: "suggestion", mode: "instant" }));
          const assistantRecords = { subscribe: (listener) => assistant.state.subscribe(listener), getSnapshot: () => {
            const next = assistant.state.getSnapshot().answers;
            if (next !== prior) {
              prior = next;
              records = next.map((answer) => ({ ...answer, kind: "suggestion", mode: "instant" }));
            }
            return records;
          } };
          return { hooks: { transcript, meetingState: meetingView.state, assistant: assistant.state, assistantRecords }, meetingCopy: ctx3.locale.bind("meeting"), live: { generateSummary: async (meetingId) => {
            const result = await ctx3.remote.meeting.generateMeetingSummary(id, meetingId);
            if (!result.ok) throw new Error(result.error.message);
          }, recordings, refine: (meetingId, provider) => {
            void ctx3.meetings.view(id).refine(meetingId, provider);
          }, mount: () => assistant.mount(true), setMode: (mode) => assistant.setMode(mode), testQuestion: (text) => assistant.testQuestion(text), selectModel: (selection) => assistant.selectModel(selection), loadModels: async () => {
            const result = await ctx3.remote.session.modelCatalog();
            if (!result.ok) throw new Error(result.error.message);
            return result.value;
          } } };
        } }, Body)), "meeting: body");
        ctx3.effect(() => ctx3.slots.inject("meeting.shell.controls", () => ctx3.slots.register({ name: "meeting.shell.controls", locale: "meeting", inject: (id) => {
          ctx3.uiConversation.binding(id).activate("meeting");
          const view = ctx3.meetings.view(id);
          return { view, hooks: { meetingState: view.state }, browser: pageBrowser };
        } }, MeetingTab)), "meeting: controls");
        ctx3.effect(() => ctx3.slots.inject("main", () => {
          if (launchedAsMeetingApp()) ctx3.layout.selectPanel(PANEL);
          return () => {
            if (ctx3.layout.panelInfo.getSnapshot().activePanelId === PANEL) ctx3.layout.selectPanel(null);
          };
        }), "meeting: start the installed meeting app in its own shell");
      });
    });
  } catch (error51) {
    console.error("[meeting] activation failed", error51);
    throw error51;
  }
}
return module.exports;}});
