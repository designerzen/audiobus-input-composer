export const STYLES = `
:host{display:block;--bg:#15171e;--panel:#1b1e27;--line:#343844;--text:#f0eee6;--muted:#a8adb8;--accent:#d0e9aa;--emotion-accent:#f4d35e;color:var(--text);font:14px/1.5 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color-scheme:dark;container-type:inline-size}
*{box-sizing:border-box}:host([host-clock]) #start,:host([host-clock]) #stop,:host([host-clock]) .output-row{display:none}button,input,select{font:inherit}button,select,input{accent-color:var(--accent)}button,select,input[type=text],input[type=number]{border:1px solid var(--line);border-radius:7px;background:#222631;color:var(--text);min-height:44px;padding:9px 12px}button{cursor:pointer;font-weight:550;transition:background .15s,border-color .15s,transform .1s}button:hover{border-color:#868c9b;background:#303542}button:active:not(:disabled){transform:translateY(1px)}button:disabled{opacity:.4;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:4px}button.primary{background:var(--accent);color:#192418;border-color:var(--accent)}button.primary:hover{background:#e0f5c1}.secondary{background:transparent}.danger{color:#f5b7b7}
.instrument{background:var(--bg);border:1px solid var(--line);border-radius:16px;overflow:clip;box-shadow:inset 0 1px 0 #ffffff0a}
.transport{position:sticky;top:0;z-index:4;display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--panel);padding:12px 20px;border-bottom:1px solid var(--line)}
.transport-buttons{flex:1;max-width:480px}
.live{font-size:11px;color:var(--muted);letter-spacing:.08em;text-transform:uppercase;display:flex;align-items:center;gap:8px}.dot{width:7px;height:7px;border-radius:50%;background:#717885;transition:background .2s,box-shadow .2s}.live[data-playing=true] .dot{background:var(--accent);box-shadow:0 0 12px var(--accent)}.bar-pill{font-variant-numeric:tabular-nums;font-size:10px;padding:2px 7px;border-radius:999px;border:1px solid var(--line);color:var(--muted);display:none}.live[data-playing=true] .bar-pill{display:inline-block;border-color:#4b5365;color:var(--text)}
.workspace{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr)}.expression{padding:18px 24px;min-width:0;border-right:1px solid var(--line);display:flex;flex-direction:column}.hint{font-size:11px;color:var(--muted)}.wheel-wrap{position:relative;display:grid;place-items:center;flex:1;min-height:0;padding:0;isolation:isolate}.wheel-wrap:before{content:'';position:absolute;width:75%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--emotion-accent) 18%,transparent),transparent 72%);pointer-events:none;transition:background .35s}.emotion-star{touch-action:none;user-select:none;position:relative;display:block;width:100%;height:100%;min-height:0;aspect-ratio:1;overflow:visible}.emotion-star path{cursor:pointer;transition:filter .15s,stroke-width .15s;outline:none}.emotion-star path:hover{filter:brightness(1.2)}.emotion-star path[aria-pressed=true]{stroke:#fff;stroke-width:2.2px;filter:drop-shadow(0 0 5px #ffffff99)}.emotion-star path.path-step{stroke:#fff;stroke-width:1.6px;stroke-dasharray:3 2;filter:brightness(1.15)}.emotion-star path.sounding{stroke:var(--accent);stroke-width:2.4px;filter:drop-shadow(0 0 6px var(--accent))}.emotion-star path:focus-visible{stroke:#fff;stroke-width:3px;filter:drop-shadow(0 0 6px #fff)}.wheel-description{text-align:center;min-height:0;margin:8px 0}.selected-label{font:26px/1.2 Georgia,serif;margin-bottom:5px;color:var(--text)}.selection-meta{font-size:11px;color:var(--muted)}.selection-meta .family{color:var(--emotion-accent);font-weight:600}.field{display:flex;flex-direction:column;gap:6px;min-width:0}label,.field-label{font-size:12px;color:var(--muted)}select,input{width:100%}input[type=range]{padding:0;min-height:44px;margin:0;cursor:pointer}output{color:var(--text);font-variant-numeric:tabular-nums}.range-label{display:flex;justify-content:space-between;gap:10px}
.controls{min-width:0;display:flex;flex-direction:column;gap:12px;padding:20px 24px;justify-content:center}
.steering output{font-weight:600;color:var(--accent)}
input[type=range]{touch-action:pan-y;accent-color:var(--accent)}
input[name=exploration]{accent-color:#cbb5ff}
#explore-value{color:#d6c6ff}
button,summary,.part,select{touch-action:manipulation}
select{font-size:14px;text-overflow:ellipsis}
button,summary,input,select,.part{scroll-margin-top:80px}
.setup,.settings{padding:14px 24px;display:grid;gap:12px}
.setup-grid{grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))}
.settings{padding-block:0;gap:0}
.settings summary{line-height:44px;min-height:44px}
.settings .more-body{padding:8px 0 18px}
.seed-row button{white-space:nowrap}
.control-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.seed-row{display:flex;gap:7px}.seed-row input{min-width:0}.seed-row button{padding:7px 12px}.parts{display:flex;flex-wrap:wrap;gap:7px}.part{display:flex;align-items:center;gap:7px;min-height:44px;background:#222631;border:1px solid var(--line);border-radius:6px;padding:7px 11px;font-size:11px;color:var(--text);cursor:pointer;transition:border-color .15s,background .15s}.part input{width:14px;margin:0}.part:has(input:checked){border-color:#667357}.transport-buttons{display:flex;flex-wrap:wrap;gap:8px}.transport-buttons .primary{flex:1}.applied-wrap{background:#12151b;overflow:hidden}.phrase-progress{height:3px;background:#222631;width:100%}.phrase-progress-fill{height:100%;width:0%;background:linear-gradient(90deg,var(--emotion-accent),var(--accent));transition:width .08s linear}.applied{font-size:11px;line-height:1.65;color:var(--muted);min-height:38px;padding:10px 13px;margin:0}.applied strong{color:var(--text);font-weight:500}.output-row{display:grid;grid-template-columns:1fr 110px;gap:12px;align-items:end}.input-row{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:end}.more{border-top:1px solid var(--line)}.more summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--muted);list-style-position:inside}.more summary:hover,.more[open] summary{color:var(--text)}.more-body{display:flex;flex-direction:column;gap:14px;padding-top:14px}.more-body>.part{align-self:flex-start}.error{color:#f5b7b7}
.score-section{border-top:1px solid var(--line);padding:25px 28px}
.performance{min-width:0}.perf-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;flex-wrap:wrap}.perf-title,.perf-meta{display:flex;align-items:center;gap:8px;min-width:0}.perf-kicker{font-size:10px;font-weight:650;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}.perf-target{font-size:11px;font-variant-numeric:tabular-nums;color:var(--text);padding:2px 8px;border:1px solid var(--line);border-radius:999px;background:#222631;white-space:nowrap}.perf-status{font-size:11px;color:var(--muted)}.perf-clear{min-height:44px;padding:2px 10px;font-size:11px;border-radius:999px;background:transparent}.perf-clear[hidden]{display:none}.perf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.cue{display:flex;flex-direction:column;align-items:stretch;justify-content:space-between;gap:3px;min-width:0;min-height:54px;padding:9px 10px;text-align:left;background:#1f232e}.cue-top{display:flex;align-items:center;justify-content:space-between;gap:6px}.cue-name{font-size:12px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cue-key{font:10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);padding:2px 5px;border:1px solid var(--line);border-radius:4px;background:#151820;flex-shrink:0}.cue-hint{font-size:10px;line-height:1.25;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cue.armed{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,#1f232e)}.cue.armed .cue-name,.cue.armed .cue-key{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 45%,var(--line))}.cue.active-cue{border-color:var(--emotion-accent);background:color-mix(in srgb,var(--emotion-accent) 11%,#1f232e)}.bar-cue{font-size:9px;font-weight:650;letter-spacing:.04em;text-transform:uppercase;color:var(--accent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bar-cue:empty{display:none}.chord.next-bar{border-style:dashed;border-color:#5d6577}.chord.cue-armed{border-style:solid;border-color:var(--accent);background:#d0e9aa10}.roll-cut{fill:#0e1016;opacity:.68}.cut-line{stroke:var(--emotion-accent);stroke-width:1.4;stroke-dasharray:4 3}.score-meta{font-size:11px;color:var(--muted);margin-bottom:12px}.roll-scroll{overflow-x:auto;border:1px solid var(--line);border-radius:9px;background:#12151c}.roll{width:100%;min-width:560px;display:block;height:200px}.roll text{font-family:system-ui,sans-serif;fill:#7e8798;font-size:9px}.roll .grid-line{stroke:#2e3340;stroke-width:1}.roll .minor-grid{stroke:#202530;stroke-width:.6}.roll .drum-sep{stroke:#2c3140;stroke-width:.8;stroke-dasharray:3 3}.roll .note{transition:filter .1s,opacity .1s}.roll .note.active{filter:brightness(1.45) drop-shadow(0 0 4px #ffffffaa);opacity:1!important}.playhead{stroke:var(--accent);stroke-width:1.5;display:none}.chords{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px;margin-top:10px}.chord{display:block;width:100%;min-height:0;padding:10px 8px 8px;border:1px solid var(--line);border-radius:7px;min-width:0;position:relative;overflow:hidden;background:transparent;color:var(--text);font-weight:400;text-align:left;transition:border-color .15s,background .15s}.chord:hover{background:#ffffff08;border-color:#868c9b}:host([host-clock]) .chord{cursor:default}.chord-top{display:flex;justify-content:space-between;align-items:baseline;gap:4px}.chord .number{color:var(--muted);font-size:9px;font-variant-numeric:tabular-nums}.chord .roman{color:var(--emotion-accent);font-size:10px;font-weight:600;opacity:.85}.chord strong{font:18px Georgia,serif;display:block;margin:3px 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.chord .bar-emotion{display:inline-flex;align-items:center;gap:4px;font-size:9px;color:var(--text);margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.chord .bar-emotion:before{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--bar-emo,var(--emotion-accent));flex-shrink:0}.chord small{font-size:9px;line-height:1.2;color:var(--muted);display:block}.chord .bar-bridge{display:block;font-size:9px;line-height:1.25;margin-top:2px;color:var(--accent);opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.chord.bridged{border-right-color:color-mix(in srgb,var(--accent) 45%,var(--line))}.chord .tension-bar{display:block;height:2px;margin-top:7px;background:#232734;border-radius:2px;position:relative}.chord .tension-fill{display:block;border-radius:2px}.chord .tension-target{position:absolute;top:-2px;width:2px;height:6px;margin-left:-1px;background:var(--text);opacity:.7}.chord .tension-fill{height:100%;background:var(--emotion-accent);opacity:.65}.chord.cadence{border-color:#738360}.chord.current{background:#d0e9aa15;border-color:var(--accent)}.legend{display:flex;gap:15px;font-size:10px;color:var(--muted);margin-top:13px;flex-wrap:wrap}.legend span{display:inline-flex;align-items:center}.legend span:before{content:'';display:inline-block;width:7px;height:7px;border-radius:2px;background:var(--swatch);margin-right:6px}.footer{padding:18px 28px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:20px}.reason{font-size:12px;color:var(--muted);margin:0;flex:1;min-width:0}.footer .buttons{display:flex;flex-wrap:wrap;gap:7px}.footer button{font-size:11px;min-height:38px}.colophon{padding:12px 28px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:15px;font-size:10px;color:var(--muted)}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
#song-arrangement{padding:18px 24px;border-top:1px solid var(--line)}.song-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}.song-actions span{font-size:12px;color:var(--muted);flex:1;min-width:160px}#song-map{display:flex;flex-wrap:wrap;gap:6px}#song-map button{font-size:11px;min-height:44px}#song-map [aria-current=step],#repeat-section[aria-pressed=true]{border-color:var(--accent);background:#d0e9aa15}#song-map [aria-pressed=true]{border-style:dashed;border-color:var(--accent)}[hidden]{display:none!important}
.emoji{font-family:"Composer Noto Emoji","Noto Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif;font-weight:400;font-style:normal;line-height:1;display:inline-block;flex-shrink:0;vertical-align:-.08em}.emoji:not(:last-child){margin-inline-end:.4em}select,option{font-family:"Composer Noto Emoji",system-ui,-apple-system,"Segoe UI",sans-serif}.selected-emotion{display:flex;align-items:center;justify-content:center;gap:10px}.selected-emotion .emoji{font-size:26px;margin:0}.selected-emotion .selected-label{margin-bottom:0}.cue-name{display:flex;align-items:center;gap:8px}.cue-icon{font-size:23px;margin:0!important}.cue{min-height:66px}.cue-top{gap:4px}

.cycles{min-width:0}
.cycle-pads,.cycle-actions{display:grid;gap:7px;grid-template-columns:repeat(3,minmax(0,1fr))}
.cycles button{padding-inline:4px;font-size:13px}
.cycle-pads button[aria-pressed=true]{background:#323e30;border-color:var(--accent);color:var(--accent)}
#cycle-count{color:var(--accent);font-weight:400}
#cycle-source{font:16px/1.4 ui-monospace,monospace}
#cycle-source[aria-invalid=true]{border-color:#f5b7b7}
#cycle-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:3px}
#cycle-strip div{position:relative;height:32px;border-radius:4px;background:repeating-linear-gradient(90deg,#14161d 0 calc(25% - 1px),#282b36 calc(25% - 1px) 25%)}
#cycle-strip div.now{outline:1px solid var(--accent);background-color:#303935}
#cycle-strip i{position:absolute;height:21%;border-radius:2px;background:var(--accent);border-right:1px solid var(--bg)}
#cycle-strip div:nth-child(4n) i{background:var(--emotion-accent)}
@container (min-width:620px){.cycle-pads{grid-template-columns:repeat(6,minmax(0,1fr))}#cycle-strip{grid-template-columns:repeat(8,1fr)}}
.pin-row{display:flex;align-items:center;gap:10px;margin-top:12px}
.pin-row button{flex:none;min-width:54px}
.pin-row .hint{flex:1}
#pin-bar[aria-pressed=true],.chords.picking .chord{border-color:var(--accent);background:#d0e9aa10}
.chord{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#trade-status{padding:8px;color:var(--accent);text-align:center;font-weight:600;background:#d0e9aa0b}
.cue.armed{box-shadow:inset 0 -3px var(--accent)}
.cue-name{font-size:13px}
.cue-hint{font-size:11px}
.cue-icon{color:var(--accent)}
.cue[data-cue=variation] .cue-icon,.cue[data-cue=theme] .cue-icon,.cue[data-cue=fill] .cue-icon{color:#d6c6ff}
.perf-head{min-height:44px;gap:6px}
.perf-meta{flex:1;justify-content:flex-end;text-align:right}
.perf-status{line-height:1.3}
@container(max-width:880px){
  .cue-key{display:none}
  .cue-name{font-size:12px;gap:5px}
  .controls,.expression{padding:14px}
  .cue{padding:8px}
  .footer{flex-direction:column;align-items:stretch}
  .chords{grid-template-columns:repeat(4,minmax(0,1fr))}
}
@container(min-width:651px) and (max-width:820px){
  .cue-top{justify-content:center}
  .cue-name{flex-direction:column;gap:4px}
  .cue-hint{display:none}
  .controls{gap:10px}
  .expression .control-grid{grid-template-columns:1fr;gap:6px}
  .wide-label{display:none}
}
@container(max-width:650px){
  .workspace{grid-template-columns:minmax(0,1fr)}
  .expression{display:grid;grid-template-columns:min(52%,230px) minmax(0,1fr);gap:14px;align-items:center;border:0;padding:10px 14px}
  .wheel-wrap{aspect-ratio:1}
  .emotion-controls{min-width:0}
  .emotion-controls .control-grid{grid-template-columns:1fr;gap:6px}
  .wheel-description{margin:0 0 6px}
  .selected-label{font-size:20px}
  .selected-emotion .emoji{font-size:20px}
  .selected-emotion{gap:6px}
  .selection-meta,.wide-label{display:none}
  .transport{padding:9px 12px}
  .transport-buttons{flex-wrap:nowrap}
  .transport-buttons button{font-size:13px;padding:8px 10px}
  .live{letter-spacing:0}
  .controls,.setup,.score-section,.footer,#song-arrangement{padding:12px 14px}
  .settings{padding:0 14px}
  .controls{gap:8px;padding-top:0}
  .setup-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .field{gap:2px}
  .perf-head{margin-bottom:6px}
  .perf-grid{gap:6px}
  .cue{min-height:56px;padding:6px}
  .cue-top{justify-content:center}
  .cue-hint{text-align:center}
  .colophon{padding:12px 14px}
  .part{flex:auto;justify-content:center;padding:6px 8px}
  .parts{gap:5px}
  select{padding-inline:7px}
}
@container(max-width:530px){
  #live-label{display:none}
  .live[data-playing=false]{display:none}
  .transport-buttons button{flex:1}
  .transport{gap:6px;padding:8px}
  .transport-buttons{gap:5px}
  .dot{display:none}
  .bar-pill{padding:2px 4px}
  .range-label{gap:3px}
  .control-grid{gap:9px}
  .cue-name{flex-direction:column;gap:4px;font-size:12px}
  .cue-icon{font-size:20px}
  .cue-hint{display:none}
  .cue{justify-content:center;min-height:62px}
  .cue-name{white-space:normal;text-align:center}
  .perf-status{font-size:11px}
  .perf-title{flex-shrink:0}
  .perf-target{font-size:10px;padding:2px 5px}
  .settings .control-grid,.input-row,.output-row{grid-template-columns:minmax(0,1fr)}
  .colophon{flex-wrap:wrap;gap:4px}
}
@container(max-width:365px){
  .selected-label{font-size:16px}
  .selected-emotion .emoji,.transport-buttons .emoji{display:none}
  .controls,.expression,.setup{padding-inline:9px}
  .expression{gap:8px}
  .range-label{font-size:11px}
  .transport-buttons button{padding:6px}
  .perf-head{flex-wrap:wrap}
  .cue-name{font-size:11px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
`;
