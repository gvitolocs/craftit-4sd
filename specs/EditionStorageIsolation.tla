---------------------------- MODULE EditionStorageIsolation ----------------------------
(*
  Two tabs on the same origin, two editions of the assessment tool, one localStorage.

  Modelled from:
    app/js/app.js          STORAGE_KEY = "craftit.journey.v1" (line 37) - one fixed
                           literal, not per page or per edition; save() (line 223),
                           renderIntro()'s resume link built straight off that key
                           (lines 297-319), the resume decision at line 478.
    app/js/journey/visit.js ACTIVE_KEY = "craftit.journey.active" (line 12) in
                           sessionStorage, setActive() (line 15) and resumableIds()
                           (line 28) - the per-tab half of the pair, every access inside
                           a try/catch.
    app/js/journey/report.js SIZE_KEY = "craftit.size.v1" (line 168),
    app/js/journey/share.js  STORAGE_KEY = "craftit.share.v1" (line 16), whose saved
                           record must belong to the route it is read for (shareFor,
                           line 41).
    app/js/app.js          storage() returns null when the whole object throws
                           (lines 41-47): blocked storage behaves like a new visit.

  A second edition of the tool on the same origin - the video pilot beside
  /self-assessment-tool - writes through these same literals. That is the whole bug:

    NamespaceVideoKeys = FALSE  the video edition writes the original's keys, so
      * its answers land in "craftit.journey.v1" (NoCrossEditionContamination), and
      * the next reload of /self-assessment-tool finds an answer payload there and shows
        "Continue my saved visit" for a journey that was never the visitor's (the spurious
        resume state, OriginalResumeOnlyFromOriginalVisit).

  With namespaced keys the two editions cannot see each other and the tool keeps its own
  saved visit.
*)

EXTENDS Integers, FiniteSets

CONSTANT NamespaceVideoKeys (* TRUE = the fixed model, FALSE = the shared-key bug *)
CONSTANT MaxFlips           (* how often the visitor may change the browser's storage
                               setting, so the blocked-storage fault is bounded *)

Editions == {"tool", "video"}

(* The two localStorage keys this model writes: the journey's answers (app.js) and the
   share record (share.js). "craftit.size.v1" (report.js) is the same shape and is left
   out to keep the state space crisp. *)
Bases == {"journey", "share"}

NoVal == "none"
Val == {NoVal} \cup Editions
(* The in-flight write, and the idle stand-in for "no write". Idle keeps the record's shape:
   TLC will not compare a record with a string, and TypeOK's set holds both cases. *)
NoBusy == [tab |-> "none", base |-> "none"]
Screens == {"intro", "resume", "journey", "saving", "failed"}
Flags == {"on", "off"}

VARIABLES local, sess, screen, blocked, flips, busy

vars == <<local, sess, screen, blocked, flips, busy>>

(* Which storage slot a write by edition e goes to. The fixed model gives each edition
   its own namespaced slot; the buggy build addresses the original's slot whatever
   edition is writing - a single literal key shared by every page on the origin. *)
Slot(e) == IF NamespaceVideoKeys THEN e ELSE "tool"

Init ==
  /\ local = [p \in Bases \X Editions |-> NoVal]
  /\ sess = [e \in Editions |-> "off"]
  /\ screen = [e \in Editions |-> "intro"]
  /\ blocked = {}
  /\ flips = 0
  /\ busy = NoBusy

(* A write begins: localStorage.setItem, then the sessionStorage mark of visit.js. One
   write is in flight at a time (the tool saves synchronously, one answer at a time). *)
StartSave(e, b) ==
  /\ busy = NoBusy
  /\ busy' = [tab |-> e, base |-> b]
  /\ screen' = [screen EXCEPT ![e] = "saving"]
  /\ UNCHANGED <<local, sess, blocked, flips>>

(* The write lands. A blocked storage swallows it - the try/catch of app.js's save() and
   visit.js's setActive() - and the in-memory journey is unaffected. *)
FinishSave ==
  /\ busy # NoBusy
  /\ local' = IF busy.tab \in blocked
              THEN local
              ELSE [local EXCEPT ![<<busy.base, Slot(busy.tab)>>] = busy.tab]
  /\ sess' = IF /\ busy.base = "journey"
                /\ busy.tab \notin blocked
             THEN [sess EXCEPT ![busy.tab] = "on"]
             ELSE sess
  /\ screen' = [screen EXCEPT ![busy.tab] = "journey"]
  /\ busy' = NoBusy
  /\ UNCHANGED <<blocked, flips>>

(* A reload of the tab. resumableIds() needs this tab's own sessionStorage mark AND the
   answers in localStorage; blocked storage gives up and the tab opens on the intro
   rather than throwing (app.js:478, visit.js:28). *)
Reload(e) ==
  /\ screen[e] # "saving"
  /\ screen' = [screen EXCEPT ![e] =
                  IF e \in blocked THEN "intro"
                  ELSE IF /\ sess[e] = "on"
                       /\ local[<<"journey", e>>] # NoVal
                  THEN "resume" ELSE "intro"]
  /\ UNCHANGED <<local, sess, blocked, flips, busy>>

(* A second tab on the same page: localStorage is shared, sessionStorage is not, so a
   new visit opens on the intro with a "Continue" link rather than on the answers
   someone else left there (visit.js:4-8). *)
NewTab(e) ==
  /\ sess' = [sess EXCEPT ![e] = "off"]
  /\ screen' = [screen EXCEPT ![e] = "intro"]
  /\ UNCHANGED <<local, blocked, flips, busy>>

Block(e) ==
  /\ e \notin blocked
  /\ flips < MaxFlips
  /\ blocked' = blocked \cup {e}
  /\ flips' = flips + 1
  /\ UNCHANGED <<local, sess, screen, busy>>

Unblock(e) ==
  /\ e \in blocked
  /\ blocked' = blocked \ {e}
  /\ UNCHANGED <<local, sess, screen, flips, busy>>

Next ==
  \/ \E e \in Editions, b \in Bases : StartSave(e, b)
  \/ FinishSave
  \/ Reload("tool") \/ Reload("video")
  \/ NewTab("tool") \/ NewTab("video")
  \/ Block("tool") \/ Block("video")
  \/ Unblock("tool") \/ Unblock("video")

(* --- Safety --- *)

TypeOK ==
  /\ local \in [Bases \X Editions -> Val]
  /\ sess \in [Editions -> Flags]
  /\ screen \in [Editions -> Screens]
  /\ blocked \subseteq Editions
  /\ flips \in 0..MaxFlips
  /\ busy \in {NoBusy} \cup [tab: Editions, base: Bases]

(* Every stored entry says which edition wrote it, and that edition owns the slot. The
   video pilot overwriting craftit.journey.v1 is what makes this fail. *)
NoCrossEditionContamination ==
  \A b \in Bases : \A e \in Editions : local[<<b, e>>] # NoVal => local[<<b, e>>] = e

(* /self-assessment-tool only offers to resume a visit the tool itself saved: a resume
   state built from the video pilot's answers is the spurious "Continue my saved visit". *)
OriginalResumeOnlyFromOriginalVisit ==
  screen["tool"] = "resume"
    => (/\ local[<<"journey", "tool">>] # NoVal
        /\ local[<<"journey", "tool">>] = "tool")

(* Every read and write in the model goes through the guarded paths of app.js (the
   storage() helper and save()'s try/catch) and visit.js (setActive, resumableIds), so a
   blocked or throwing storage reads as a new visit. The page app.js:511-517 falls back to
   when a load actually throws is "failed", and no guarded storage path may reach it. *)
BlockedStorageNeverCrashes ==
  \A e \in Editions : screen[e] # "failed"

(* The half of the pair that lives in sessionStorage: a tab resumes only from its own
   mark, which is what keeps a second person on the same device out of the answers. *)
ResumeNeedsThisTabsActiveFlag ==
  \A e \in Editions : screen[e] = "resume" => sess[e] = "on"

(* --- Liveness --- *)

Wf(A) == WF_vars(A)

(* A write that begins eventually finishes, so a blocked or slow storage never leaves a
   tab on "saving". The fairness is a part of the specification rather than a hypothesis of
   the assertion, which is the shape both checkers are built for. *)
Fair == Wf(FinishSave)

Spec == Init /\ [][Next]_vars /\ Fair

SavesSettle == []<>(busy = NoBusy /\ screen["tool"] # "saving")

Property == SavesSettle

================================================================================
