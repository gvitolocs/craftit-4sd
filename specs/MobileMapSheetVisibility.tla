---------------------------- MODULE MobileMapSheetVisibility ----------------------------
(*
  The ecosystem card as a bottom sheet on a phone, /map-b (Lucina finding b270b984ee4bd0e8).

  Modelled from:
    app/js/map-b/main.js   SHEET_PX = 640 (line 81), sheetMode() reading
                           matchMedia("(max-width: 640px)") (lines 424-430), the JS-side
                           bookkeeping sheetOpen/sheetFrom (lines 433-435), syncSheet()
                           (lines 442-460) which is the ONLY place the class is toggled
                           and the only place the focus is handed back, choose()
                           (lines 468-491), clearCard() (lines 495-505) and the Escape
                           handler (lines 543-545).
    app/css/map-b.css      #eco-card.eco-card--sheet: position: fixed, inset: auto 0 0 0,
                           max-height: 75svh, overflow-y: auto,
                           overscroll-behavior: contain (lines 909-921), inside
                           @media (max-width: 640px) (line 853). The ball's own box is
                           capped at max-height: 60svh (line 304).

  Three findings, three constants:

    HalfHeightSheet = FALSE      the shipped sheet is 75 lines of a 100-line viewport over
        a ball that needs 60 of them: 25 lines are left, so the map the visitor was
        looking at is gone. The fixed model measures the sheet at 50.

    IsolateSheetScroll = FALSE   without overscroll-behavior: contain, a flick inside the
        sheet reaches the page behind it and pans the globe.

    SyncOnResize = FALSE         syncSheet() is called from choose() and clearCard() and
        from nowhere else - there is no resize or orientationchange listener in
        map-b/main.js. Turn the phone from portrait to landscape with a place chosen and
        the media query stops matching while the class is still on the card, or the other
        way round and a chosen place never gets its sheet. The class, the sheetOpen flag
        and the focus are left out of step with the viewport until the next pick.
*)

EXTENDS Integers, FiniteSets

CONSTANT HalfHeightSheet   (* TRUE = the sheet covers at most half the viewport *)
CONSTANT IsolateSheetScroll (* TRUE = a scroll in the sheet never reaches the globe *)
CONSTANT SyncOnResize      (* TRUE = the sheet is re-synced when the viewport changes *)
CONSTANT MaxScroll         (* how far the sheet's own scroll runs *)

(* The three viewport shapes the page answers to: desktop, a phone held up, a phone held
   sideways. Only the portrait phone is at or under SHEET_PX, so only it opens a sheet. *)
Modes == {"desktop", "mobilePortrait", "mobileLandscape"}
SheetMode(m) == m = "mobilePortrait"

Places == {"flanders", "skane", "estonia"}
NoPlace == "none"

(* Where the focus can be. "sheetClose" is the sheet's own Close button, which the sheet
   puts the focus on as it opens (main.js:459). "none" is sheetFrom's null - no origin
   saved - and can never be document.activeElement itself. *)
Foci == {"none", "page", "row", "globe", "sheetClose"}
FocusVals == {"page", "row", "globe", "sheetClose"}

(* How much of a 100-line viewport the sheet takes. *)
SheetCovers == IF HalfHeightSheet THEN 50 ELSE 75

(* The ball needs 40 of those lines to stay recognisable; its box is capped at 60svh and
   the page has no more to give it. *)
NeedsLines == 40
MapVisible(cover) == 100 - cover >= NeedsLines

Pans == 0..2
NextPan(p) == IF p = 2 THEN 0 ELSE p + 1

VARIABLES mode, chosen, sheetClass, sheetOpen, prevFocus, focus, leak, scrollY, globeY

(* sheetClass : the .eco-card--sheet class on #eco-card
   sheetOpen  : main.js's own flag, the source of the focus-return decision
   prevFocus  : sheetFrom, what had the focus before the sheet opened
   focus      : document.activeElement, reduced to the four places it can be here
   leak       : a scroll inside the sheet reached the page behind it
   scrollY    : the sheet's own scroll position
   globeY     : the globe's rotation, which only a drag on the map may change *)
vars == <<mode, chosen, sheetClass, sheetOpen, prevFocus, focus, leak, scrollY, globeY>>

(* What the two viewport-driven actions decide, as plain functions of the state: while
   these decisions sat in a LET block wrapped around the primed assignments, tlaplusplus
   gave Choose and Rotate no successors at all, so they are spelled out here instead. *)

(* The element that had the focus when the card was opened: the focus itself with no sheet
   up, sheetFrom once there is one (main.js:453-456). *)
Origin == IF ~sheetClass THEN focus ELSE prevFocus

(* Whether the card carries the sheet class after the viewport becomes m. With a resize
   listener syncSheet() re-decides from the new viewport; without one the class simply
   stays where the last pick left it. *)
UpAfter(m) == IF SyncOnResize THEN chosen # NoPlace /\ SheetMode(m) ELSE sheetClass
GoesDown(m) == sheetClass /\ ~UpAfter(m)
ComesUp(m) == ~sheetClass /\ UpAfter(m)

(* The two focus decisions, likewise: a top-level definition may spread an IF over lines,
   an action's conjunction list must not. *)
FocusOnChoose ==
  IF SheetMode(mode)
  THEN "sheetClose"
  ELSE IF sheetClass /\ Origin # "none" THEN Origin ELSE focus

OriginOnRotate(m) ==
  IF ComesUp(m) THEN focus ELSE (IF GoesDown(m) THEN "none" ELSE prevFocus)

FocusOnRotate(m) ==
  IF ComesUp(m) THEN "sheetClose"
  ELSE (IF GoesDown(m) /\ prevFocus # "none" THEN prevFocus ELSE focus)

Init ==
  /\ mode = "desktop"
  /\ chosen = NoPlace
  /\ sheetClass = FALSE
  /\ sheetOpen = FALSE
  /\ prevFocus = "none"
  /\ focus = "page"
  /\ leak = FALSE
  /\ scrollY = 0
  /\ globeY = 0

(* A place picked from the row, a patch on the ball or a link in the card: chosen is set,
   the threads follow, and syncSheet() decides whether the card becomes a sheet. The
   outgoing film of a pick is not the model's business; one place is chosen at a time. *)
Choose(p) ==
  /\ p \in Places
  /\ p # chosen
  /\ chosen' = p
  /\ sheetClass' = SheetMode(mode)
  /\ sheetOpen' = SheetMode(mode)
  /\ prevFocus' = (IF SheetMode(mode) THEN Origin ELSE "none")
  /\ focus' = FocusOnChoose
  /\ leak' = (IF ~SheetMode(mode) THEN FALSE ELSE leak)
  /\ scrollY' = (IF SheetMode(mode) THEN 0 ELSE scrollY)
  /\ UNCHANGED <<mode, globeY>>

(* Close, Escape (main.js:543-545) or picking nothing: the sheet comes down and the
   focus goes back to whatever opened it (main.js:445-451). *)
ClearChoice ==
  /\ chosen # NoPlace
  /\ chosen' = NoPlace
  /\ sheetClass' = FALSE
  /\ sheetOpen' = FALSE
  /\ focus' = IF prevFocus # "none" THEN prevFocus ELSE focus
  /\ prevFocus' = "none"
  /\ leak' = FALSE
  /\ scrollY' = 0
  /\ UNCHANGED <<mode, globeY>>

(* A scroll or a flick inside the sheet. With overscroll-behavior: contain the gesture
   stops at the sheet; without it the page behind pans. *)
ScrollSheet ==
  /\ sheetClass
  /\ scrollY < MaxScroll
  /\ scrollY' = scrollY + 1
  /\ globeY' = IF ~IsolateSheetScroll THEN NextPan(globeY) ELSE globeY
  /\ leak' = IF ~IsolateSheetScroll THEN TRUE ELSE leak
  /\ UNCHANGED <<mode, chosen, sheetClass, sheetOpen, prevFocus, focus>>

(* The visitor's own gesture on the map: only a drag on the ball turns it. *)
DragMap ==
  /\ ~sheetClass
  /\ globeY' = NextPan(globeY)
  /\ UNCHANGED <<mode, chosen, sheetClass, sheetOpen, prevFocus, focus, leak, scrollY>>

(* A rotate, an orientation change or a window resize. map-b/main.js has no listener for
   any of them: with SyncOnResize the page re-runs syncSheet() - the class, the flag, the
   saved origin and the focus follow the new viewport, in both directions
   (main.js:443-459); without it nothing is re-synced until the next pick, which is the
   shipped behaviour. *)
Rotate(m) ==
  /\ m \in Modes
  /\ m # mode
  /\ mode' = m
  /\ sheetClass' = UpAfter(m)
  /\ sheetOpen' = UpAfter(m)
  /\ prevFocus' = OriginOnRotate(m)
  /\ focus' = FocusOnRotate(m)
  /\ leak' = (IF GoesDown(m) THEN FALSE ELSE leak)
  /\ scrollY' = (IF ComesUp(m) THEN 0 ELSE scrollY)
  /\ UNCHANGED <<chosen, globeY>>

Next ==
  \/ Choose("flanders") \/ Choose("skane") \/ Choose("estonia")
  \/ ClearChoice
  \/ ScrollSheet
  \/ DragMap
  \/ Rotate("desktop") \/ Rotate("mobilePortrait") \/ Rotate("mobileLandscape")

(* --- Safety --- *)

TypeOK ==
  /\ mode \in Modes
  /\ chosen \in {NoPlace} \cup Places
  /\ sheetClass \in BOOLEAN
  /\ sheetOpen \in BOOLEAN
  /\ prevFocus \in Foci
  /\ focus \in FocusVals
  /\ leak \in BOOLEAN
  /\ scrollY \in 0..MaxScroll
  /\ globeY \in Pans

(* With a sheet up there are still 40 of the 100 viewport lines left for the ball. *)
MapVisibleWhenSheetOpen == ~sheetClass \/ MapVisible(SheetCovers)

(* The class is hung on the card only where the page means it to be: a place chosen, on a
   viewport narrow enough for it. *)
SheetOnlyWhenPlaceSelectedAndMobile ==
  sheetClass <=> (chosen # NoPlace /\ SheetMode(mode))

(* main.js's flag and the rendered class are the same fact. Without a resize listener the
   two drift away from what the viewport actually is. *)
SheetFlagMatchesClass == sheetOpen <=> sheetClass

(* While the sheet is up the page knows where it came from: sheetFrom is set as the sheet
   opens (main.js:453-456), which is what makes handing the focus back possible at all. *)
SheetRemembersItsOrigin == sheetClass => prevFocus # "none"

(* Reading the sheet never moves the map behind it. *)
SheetScrollNeverMovesMap == sheetClass => ~leak

(* Once the sheet is down, nothing keeps the focus on a Close button that is no longer
   on screen: the visitor is back where they came from. *)
CloseRestoresFocus == ~sheetClass => focus # "sheetClose"

(* --- Liveness --- *)

Wf(A) == WF_vars(A)

(* The sheet is never a trap: a visitor who wants the map back can always get it, and the
   model makes that exact - the sheet is down as often as it is up. *)
Fair == Wf(ClearChoice)

Spec == Init /\ [][Next]_vars /\ Fair

SheetComesDown == []<>(~sheetClass)

Property == SheetComesDown

================================================================================
