---------------------------- MODULE FilmStageLifecycle ----------------------------
(*
  The film overlay that Stage.show() puts over the journey's photograph.

  Modelled from:
    app/js/journey/stage.js   Stage.show(key): the "serial" token (line 56), the
                              staleness guard "serial !== this.serial" (line 73), the
                              teardown of the outgoing elements (lines 90-95), and the
                              film branch "if (clip && !motionOff() ...)" (lines
                              101-111) with video.play().catch(() => video.remove()),
                              the "ended"/"error" -> video.remove() listeners and
                              video.loop = key === "intro".
    app/js/media.js           introVideo() builds the <video> that branch appends
                              (line 122); settled() bounds the wait for a picture by
                              1500 ms (line 102) - the modelled start timeout.
    app/js/motion.js          motionOff() (line 211), and app.js's two listeners that
                              pause every <video> the moment motion goes off
                              (app.js:71-74 and app.js:169-171).

  The two bugs this spec carries:

    CheckFinishToken = FALSE - the callback of a show() that a later click already
        preempted runs anyway. It still holds the elements its own call captured, so it
        rewrites the stage from bookkeeping the newest show has superseded: an old clip
        left showing over the new stop, or the class that the new stop set gone with the
        <video> the new stop mounted.

    GuardMotionOnPlaying = FALSE - the "!motionOff()" half of the append guard is
        dropped, so a film is appended and played for a visitor who asked for reduced
        motion.
*)

EXTENDS Integers, FiniteSets

CONSTANT MaxShows             (* how many stop changes one visit may make *)
CONSTANT CheckFinishToken     (* TRUE = fixed model, FALSE = the stale-token bug *)
CONSTANT GuardMotionOnPlaying (* TRUE = fixed model, FALSE = the unguarded film *)

(* The stops the journey shows: stage.js entryFor, data/strands.json, "intro"/"results". *)
Keys == {"intro", "learning", "business", "results"}

(* The stops Stage.show has a clip for - manifest.intro, a strand entry's own clip, or
   a `${from}-${key}` transition. Two of them, so a second film can genuinely be
   mounted while the first show's callback is still outstanding. *)
Clips == {"intro", "learning"}

NoTok == 0
Tokens == 1..MaxShows
AllToks == {NoTok} \cup Tokens

VARIABLES request, key, serial, mounted, films, showing, motionOff, pending

(* request  : the stop the visitor last asked for; clicks run ahead of the stage
             (app.js records a tap before init() has even wired the button)
   key      : Stage.key, the stop on screen
   serial   : Stage.serial, the identity token of the newest show()
   mounted  : mounted[t] = did the show with token t append a <video>
   films    : the <video> elements inside #stage-media
   showing  : the stage's film class
   motionOff: motion.js motionOff()
   pending  : the tokens whose asynchronous callback has not run yet *)
vars == <<request, key, serial, mounted, films, showing, motionOff, pending>>

Init ==
  /\ request = "intro"
  /\ key = "intro"
  /\ serial = NoTok
  /\ mounted = [t \in 0..MaxShows |-> FALSE]
  /\ films = {}
  /\ showing = FALSE
  /\ motionOff = FALSE
  /\ pending = {}

(* Will show() append and play a film for stop k? The fixed model answers with the
   !motionOff() of stage.js line 103; the buggy model drops that half of the guard. *)
AddFilm(k) == k \in Clips /\ (~GuardMotionOnPlaying \/ ~motionOff)

(* A click on the rail, the Begin button or results-back. Rapid clicks are allowed:
   request jumps ahead of key as often as the visitor taps. *)
Tap(k) ==
  /\ k # request
  /\ request' = k
  /\ UNCHANGED <<key, serial, mounted, films, showing, motionOff, pending>>

(* Stage.show(request). A film never shares the stage with an older film: the newest
   show owns the single slot the model keeps for #stage-media. *)
Show ==
  /\ request # key
  /\ serial < MaxShows
  /\ LET t == serial + 1
         add == AddFilm(request)
     IN  /\ key' = request
         /\ serial' = t
         /\ mounted' = [mounted EXCEPT ![t] = add]
         /\ films' = IF add THEN {t} ELSE {}
         /\ showing' = add
         /\ pending' = pending \cup {t}
         /\ UNCHANGED <<request, motionOff>>

(* The asynchronous end of one show: the decode settling, reveal()'s teardown of the
   outgoing elements, play()'s rejection, or "ended"/"error" calling video.remove().
   With CheckFinishToken it acts only for the newest token - stage.js's
   "if (serial !== this.serial) return". Without it any outstanding token acts. *)
FinishFilm(t) ==
  /\ t \in pending
  /\ (CheckFinishToken => t = serial)
  /\ pending' = pending \ {t}
  /\ films' = IF mounted[t] THEN {t} ELSE {}
  /\ showing' = mounted[t]
  /\ UNCHANGED <<request, key, serial, mounted, motionOff>>

CleanUp == \E t \in pending : FinishFilm(t)

(* The header's Reduce motion control, and a device that starts asking for reduced
   motion mid-visit: both cancel the animations and pause every <video> on the page,
   which is the modelled teardown of the film. *)
MotionOff ==
  /\ ~motionOff
  /\ motionOff' = TRUE
  /\ films' = {}
  /\ showing' = FALSE
  /\ mounted' = IF serial = NoTok THEN mounted ELSE [mounted EXCEPT ![serial] = FALSE]
  /\ UNCHANGED <<request, key, serial, pending>>

MotionOn ==
  /\ motionOff
  /\ films = {}
  /\ motionOff' = FALSE
  /\ UNCHANGED <<request, key, serial, mounted, films, showing, pending>>

(* A reload: the document goes away, so the outstanding callbacks die with it. Needed
   only to recycle the token budget, which keeps the state space bounded. *)
NewVisit ==
  /\ serial = MaxShows
  /\ request' = "intro"
  /\ key' = "intro"
  /\ serial' = NoTok
  /\ mounted' = [t \in 0..MaxShows |-> FALSE]
  /\ films' = {}
  /\ showing' = FALSE
  /\ pending' = {}
  /\ UNCHANGED motionOff

Next ==
  \/ Tap("intro") \/ Tap("learning") \/ Tap("business") \/ Tap("results")
  \/ Show
  \/ CleanUp
  \/ MotionOff
  \/ MotionOn
  \/ NewVisit

(* --- Safety --- *)

TypeOK ==
  /\ request \in Keys
  /\ key \in Keys
  /\ serial \in AllToks
  /\ mounted \in [0..MaxShows -> BOOLEAN]
  /\ films \subseteq Tokens
  /\ showing \in BOOLEAN
  /\ motionOff \in BOOLEAN
  /\ pending \subseteq Tokens

(* The film class and the <video> it stands for appear and disappear together. *)
ShowingClassMatchesPlayingVideo == showing <=> films # {}

(* Nothing moves, and nothing plays, for a visitor who asked for reduced motion. *)
ReducedMotionNeverShowsFilm == motionOff => films = {} /\ ~showing

(* #stage-media never carries two films at once. *)
AtMostOneActiveVideo == Cardinality(films) <= 1

(* The class says what the newest show() asked for. This is the check the stale-token
   bug breaks: an older show's callback rewrites it behind the newest one's back. *)
FilmMatchesLatestShow == showing <=> (serial # NoTok /\ mounted[serial])

(* --- Liveness --- *)

(* Fairness, spelled with the core WF_ and SF_ operators on the state-vector tuple, so
   the module needs nothing beyond the standard modules. *)
Wf(A) == WF_vars(A)
Sf(A) == SF_vars(A)

Fair ==
  /\ Sf(Tap("intro"))
  /\ Sf(Tap("learning"))
  /\ Sf(Tap("business"))
  /\ Sf(Tap("results"))
  /\ Sf(Show)
  /\ Sf(CleanUp)
  /\ Sf(MotionOff)
  /\ Sf(MotionOn)
  /\ Sf(NewVisit)

(* Whatever the visitor taps, the stage gets there. The fairness is part of the
   specification, so what is checked is the page's own behaviour, not a logic puzzle. *)
Spec == Init /\ [][Next]_vars /\ Fair

StageCatchesUp == []<>(request = key)

Property == StageCatchesUp

================================================================================
