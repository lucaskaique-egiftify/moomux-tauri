import { shallowReactive } from "vue";
import { normalizeHost } from "./host.js";

const host = (localStorage.getItem("host") || "").trim();

// UI state that more than one region reads. app.js owns the writes for now.
export const store = shallowReactive({
  host,                                            // the computer this page talks to; "" is the local one
  activeComputer: normalizeHost(host) || host,
  snapshot: { sessions: [], views: {} },           // latest Watch snapshot
  online: false,                                   // the Watch stream is up
  switching: false,                                // a computer switch is in flight
  selected: null,                                  // selected session id
  pane: null,                                      // the attached terminal pane for `selected`
  showingPaneDetails: false,                       // the phone shows details over a live pane
  folderFirst: localStorage.getItem("folderFirst") === "true",
  diff: null,                                      // forms.js asks the Changes sheet to show a Diff reply (see DiffSheet.vue)
  file: { back: "", title: "", status: "", content: "" }, // what the file sheet shows
  phoneSettings: null,                             // asks the phone Settings screen to open: "root" or "agents"
  phoneGhostty: false,                             // the phone has the native Ghostty renderer
  deviceDefaults: null,                            // { autofocusNewSession, mergeRightLinks } from mac-settings.js; importing it here would reorder the CSS
  computerName: null,                              // computerName(target), set by app.js
  forms: shallowReactive({}),                      // installForms options plus the create and manage sheets' controllers, filled by forms.js and the sheets
  detail: null,                                    // what the detail pane shows, assembled by app.js details() (see DetailPane.vue)
  detailStatus: { text: "", shown: false },        // the phone's worktree change summary row
  detailLinks: { ticket: "", pr: "", merge: "", open: null }, // the phone's ticket, pull request and MergeRight links
  inspector: null,                                 // { session, view, connected, force } for the Mac inspector; a new object per update
  inspectorTools: null,                            // calls the Mac inspector needs from app.js (set once by app.js)
  paneError: "",                                   // the detail pane's alert text
  dispatch: null,                                  // sessionAction(method, args), set by app.js
});
