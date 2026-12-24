import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { CalendarPicker } from './components/CalendarPicker';
import { IndexLegend } from './components/IndexLegend';
import { CoordinateForm, MapPicker } from './components/MapPicker';
import { Logo } from './components/Logo';
import { MapSheet, ScaleBar } from './components/MapSheet';
import { PuzzleBoard } from './components/PuzzleBoard';
import { Segmented } from './components/Segmented';
import { ViewPicker } from './components/ViewPicker';
import { WinDialog } from './components/WinDialog';
import { PRESET_LOCATIONS, VISUALIZATION_MODES, VisMode } from './constants';
import { formatCoordinates } from './services/graticule';
import { accentForTheme, PlaceHue, samplePlaceHue, Theme } from './services/placeAccent';
import { findRandomGoodDate, generateMosaic, getBoundingBox, getMonthlyAvailability, renderLayer } from './services/sentinelService';
import { Difficulty, GameMode, GeoLocation, MosaicData, PuzzleType } from './types';

// Fixed radius in km for the puzzle area.
// 25km radius = 50km x 50km box.
const FIXED_RADIUS_KM = 25;
const MAX_RANDOM_ATTEMPTS = 4;
/** Used when the search for a recent clear date finds nothing. */
const FALLBACK_DATE = '2023-06-01';
const THEME_KEY = 'theme';

type Outcome = 'playing' | 'solved' | 'revealed';

const GAME_MODES = [
  { value: GameMode.RANDOM, label: 'Random place' },
  { value: GameMode.CHOOSE, label: 'Choose a place' },
];
const PUZZLE_TYPES = [
  { value: PuzzleType.JIGSAW, label: 'Jigsaw' },
  { value: PuzzleType.ROTATE, label: 'Rotate' },
];
const GRID_SIZES = ([2, 3, 4, 5] as const).map((n) => ({ value: n as Difficulty, label: `${n}×${n}` }));

const HOW_TO_PLAY: Record<PuzzleType, string[]> = {
  [PuzzleType.ROTATE]: ['Every tile is in the right place, but some are turned.', 'Select a tile to turn it 90 degrees until the land lines up.'],
  [PuzzleType.JIGSAW]: [
    'Drag loose pieces onto the map, or tap a piece and then a square.',
    'Drop a piece on another to swap them. Drag it off the map to put it back.',
    'On a keyboard, use Tab and Enter to pick up and place, and Delete to put back.',
  ],
};

// Storage can be blocked by browser privacy settings; the theme then just isn't remembered.
const readTheme = (): Theme => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch { /* fall through to the system setting */ }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
};

const saveTheme = (theme: Theme) => {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch { /* not remembered */ }
};

const isCoverageError = (e: unknown) => e instanceof Error && e.message === 'INSUFFICIENT_COVERAGE';

const shuffled = <T,>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const App: React.FC = () => {
  // --- State: App Mode & Data ---
  const [mode, setMode] = useState<GameMode>(GameMode.RANDOM);
  const [location, setLocation] = useState<GeoLocation | null>(null);
  const [mosaicData, setMosaicData] = useState<MosaicData | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [visMode, setVisMode] = useState<VisMode>('VISUAL');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- State: Game ---
  const [difficulty, setDifficulty] = useState<Difficulty>(4);
  const [puzzleType, setPuzzleType] = useState<PuzzleType>(PuzzleType.JIGSAW);
  const [tileRotations, setTileRotations] = useState<number[]>([]);
  const [jigsawBoard, setJigsawBoard] = useState<(number | null)[]>([]);
  const [jigsawTray, setJigsawTray] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<Outcome>('playing');
  const [showWinDialog, setShowWinDialog] = useState(false);

  // --- State: Calendar ---
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth() + 1);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [isCalLoading, setIsCalLoading] = useState(false);

  // --- State: Appearance ---
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [placeHue, setPlaceHue] = useState<PlaceHue | null>(null);

  /** Number of the newest load. Older loads compare against it and discard their results. */
  const requestRef = useRef(0);
  const winTimerRef = useRef<number | undefined>(undefined);
  /** Which mosaic/mode the current image was rendered from, to avoid rendering twice. */
  const renderedForRef = useRef<{ data: MosaicData; mode: VisMode } | null>(null);

  const bbox = useMemo(
    () => (location ? getBoundingBox(location.lat, location.lng, FIXED_RADIUS_KM) : null),
    [location]
  );
  const coordinates = location ? formatCoordinates(location.lat, location.lng) : '';
  const placeName = location ? location.name ?? coordinates : '';

  // --- Appearance ---

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    if (placeHue) root.style.setProperty('--accent', accentForTheme(placeHue, theme).join(' '));
    else root.style.removeProperty('--accent');
  }, [theme, placeHue]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    saveTheme(next);
  };

  // --- Game ---

  const resetGame = (gridSize: number = difficulty, type: PuzzleType = puzzleType) => {
    window.clearTimeout(winTimerRef.current);
    setOutcome('playing');
    setShowWinDialog(false);

    const total = gridSize * gridSize;
    if (type === PuzzleType.ROTATE) {
      const rotations = Array.from({ length: total }, () => Math.floor(Math.random() * 4));
      if (!rotations.some((r) => r > 0)) rotations[0] = 1;
      setTileRotations(rotations);
    } else {
      setJigsawBoard(Array(total).fill(null));
      setJigsawTray(shuffled(Array.from({ length: total }, (_, i) => i)));
    }
  };

  const handleDifficultyChange = (next: Difficulty) => {
    if (next === difficulty) return;
    setDifficulty(next);
    resetGame(next, puzzleType);
  };

  const handlePuzzleTypeChange = (next: PuzzleType) => {
    if (next === puzzleType) return;
    setPuzzleType(next);
    resetGame(difficulty, next);
  };

  const handleSolved = () => {
    setOutcome('solved');
    // Leave a moment to see the finished map before the dialog covers it.
    winTimerRef.current = window.setTimeout(() => setShowWinDialog(true), 700);
  };

  const handleRotationChange = (index: number) => {
    if (outcome !== 'playing') return;
    const next = tileRotations.map((r, i) => (i === index ? r + 1 : r));
    setTileRotations(next);
    if (next.every((r) => r % 4 === 0)) handleSolved();
  };

  const handleJigsawDrop = (tileId: number, targetSlot: number) => {
    if (outcome !== 'playing') return;
    const tray = jigsawTray.filter((id) => id !== tileId);
    const board = [...jigsawBoard];
    const previousSlot = board.indexOf(tileId);
    if (previousSlot !== -1) board[previousSlot] = null;

    // The piece already there swaps places with the new one.
    const displaced = board[targetSlot];
    if (displaced !== null) {
      if (previousSlot !== -1) board[previousSlot] = displaced;
      else tray.push(displaced);
    }

    board[targetSlot] = tileId;
    setJigsawTray(tray);
    setJigsawBoard(board);
    if (board.every((id, slot) => id === slot)) handleSolved();
  };

  const handleMoveToTray = (tileId: number) => {
    if (outcome !== 'playing' || jigsawTray.includes(tileId)) return;
    setJigsawBoard(jigsawBoard.map((id) => (id === tileId ? null : id)));
    setJigsawTray([...jigsawTray, tileId]);
  };

  const handleShowAnswer = () => {
    if (outcome !== 'playing') return;
    if (puzzleType === PuzzleType.ROTATE) {
      setTileRotations(tileRotations.map((r) => Math.ceil(r / 4) * 4));
    } else {
      setJigsawBoard(Array.from({ length: difficulty * difficulty }, (_, i) => i));
      setJigsawTray([]);
    }
    setOutcome('revealed');
  };

  // --- Loading ---

  /** Clears the current puzzle and makes any load still in progress obsolete. */
  const clearPuzzle = (): number => {
    requestRef.current += 1;
    setIsLoading(false);
    setError(null);
    setCurrentImage(null);
    setMosaicData(null);
    resetGame();
    return requestRef.current;
  };

  const loadPuzzle = async (box: number[], date: string, request: number) => {
    const data = await generateMosaic(box, date);
    if (request !== requestRef.current) return;
    const url = await renderLayer(data, visMode);
    if (request !== requestRef.current) {
      URL.revokeObjectURL(url);
      return;
    }
    renderedForRef.current = { data, mode: visMode };
    setPlaceHue(samplePlaceHue(data.visualCanvas));
    setMosaicData(data);
    setCurrentImage(url);
  };

  const startRandomGame = async () => {
    const request = clearPuzzle();
    setIsLoading(true);
    const candidates = shuffled(PRESET_LOCATIONS.filter((p) => p.name !== location?.name));
    try {
      for (const candidate of candidates.slice(0, MAX_RANDOM_ATTEMPTS)) {
        setLocation(candidate);
        const box = getBoundingBox(candidate.lat, candidate.lng, FIXED_RADIUS_KM);
        const date = (await findRandomGoodDate(box)) ?? FALLBACK_DATE;
        if (request !== requestRef.current) return;
        try {
          await loadPuzzle(box, date, request);
          return;
        } catch (e) {
          if (request !== requestRef.current) return;
          if (!isCoverageError(e)) throw e;
        }
      }
      setError('No clear image turned up after several tries. Try another random place.');
    } catch (e) {
      console.error('Failed to load a random puzzle', e);
      if (request === requestRef.current) setError("The satellite image didn't load. Check your connection, then try again.");
    } finally {
      if (request === requestRef.current) setIsLoading(false);
    }
  };

  const handleDateSelect = async (date: string) => {
    if (!bbox) return;
    const request = clearPuzzle();
    setIsLoading(true);
    try {
      await loadPuzzle(bbox, date, request);
    } catch (e) {
      console.error('Failed to load the chosen puzzle', e);
      if (request !== requestRef.current) return;
      setError(isCoverageError(e)
        ? "That day's image covers only part of this area. Pick another date."
        : "The satellite image didn't load. Check your connection, or pick another date.");
    } finally {
      if (request === requestRef.current) setIsLoading(false);
    }
  };

  const handleLocationSelect = (lat: number, lng: number) => {
    clearPuzzle();
    setLocation({ lat, lng });
  };

  const handleModeChange = (next: GameMode) => {
    if (next === mode) return;
    setMode(next);
    if (next === GameMode.RANDOM) startRandomGame();
    else clearPuzzle();
  };

  const handleNext = () => {
    if (mode === GameMode.RANDOM) startRandomGame();
    else clearPuzzle();
  };

  // First puzzle.
  useEffect(() => {
    startRandomGame();
    return () => { requestRef.current += 1; };
  }, []);

  const isPicking = mode === GameMode.CHOOSE && !currentImage && !isLoading;

  useEffect(() => {
    if (!isPicking || !bbox) return;
    let cancelled = false;
    setIsCalLoading(true);
    getMonthlyAvailability(bbox, calYear, calMonth).then((dates) => {
      if (cancelled) return;
      setAvailableDates(dates);
      setIsCalLoading(false);
    });
    return () => { cancelled = true; };
  }, [isPicking, bbox, calYear, calMonth]);

  // Re-render the image when the player switches view.
  useEffect(() => {
    if (!mosaicData) return;
    const rendered = renderedForRef.current;
    if (rendered && rendered.data === mosaicData && rendered.mode === visMode) return;
    let cancelled = false;
    renderLayer(mosaicData, visMode).then((url) => {
      if (cancelled) { URL.revokeObjectURL(url); return; }
      renderedForRef.current = { data: mosaicData, mode: visMode };
      setCurrentImage(url);
    }).catch((e) => console.error('Failed to render layer', e));
    return () => { cancelled = true; };
  }, [visMode, mosaicData]);

  // Release the previous image's blob URL once it is no longer displayed.
  useEffect(() => {
    if (!currentImage) return;
    return () => URL.revokeObjectURL(currentImage);
  }, [currentImage]);

  // --- View ---

  const nextLabel = mode === GameMode.RANDOM ? 'New random place' : 'Choose another place or date';

  const heading = isPicking
    ? { title: 'Choose a place', details: [location ? `Selected: ${placeName}` : 'Click the map, or enter coordinates.'] }
    : { title: placeName, details: [location?.name && coordinates, mosaicData?.dateString].filter(Boolean) };

  return (
    <div className="mx-auto min-h-screen max-w-[1320px] overflow-x-clip px-4 pb-12 sm:px-6">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-ink py-3">
        <h1 className="lettering mr-auto flex items-center gap-2.5 text-3xl">
          <Logo theme={theme} className="h-11 w-11" />
          jigSAT Puzzle
        </h1>
        <div className="order-last w-full sm:order-none sm:w-auto">
          <Segmented label="Where to play" hideLabel options={GAME_MODES} value={mode} onChange={handleModeChange} />
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
          className="flex h-11 w-11 items-center justify-center hover:bg-well"
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <main className="grid gap-x-6 gap-y-5 pt-5 lg:grid-cols-[minmax(0,1fr)_248px] lg:grid-rows-[auto_1fr] lg:gap-y-0">
        {/* Above the board on phones; above the settings in the right column on wide screens. */}
        <div className="lg:col-start-2 lg:row-start-1 lg:border-l lg:border-ink lg:pb-5 lg:pl-6">
          <h2 className="lettering text-3xl text-accent">{heading.title}</h2>
          <div className="figures mt-1.5 flex flex-wrap gap-x-3 text-sm text-muted">
            {heading.details.map((line) => <p key={line}>{line}</p>)}
          </div>
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {error && <p role="alert" className="mb-4 border-2 border-ink p-3 font-semibold">{error}</p>}

          {isPicking ? (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <MapSheet>
                <MapPicker theme={theme} selected={location} onLocationSelect={handleLocationSelect} />
              </MapSheet>
              <div className="space-y-6">
                {location && (
                  <section aria-label="Image date">
                    <h3 className="lettering mb-2 text-2xl">Pick a date</h3>
                    <CalendarPicker
                      year={calYear}
                      month={calMonth}
                      onMonthChange={(y, m) => { setCalYear(y); setCalMonth(m); }}
                      availableDates={availableDates}
                      isLoading={isCalLoading}
                      onDateSelect={handleDateSelect}
                    />
                  </section>
                )}
                <CoordinateForm onLocationSelect={handleLocationSelect} />
              </div>
            </div>
          ) : currentImage ? (
            <PuzzleBoard
              imageUrl={currentImage}
              gridSize={difficulty}
              isGameActive={outcome === 'playing'}
              mode={puzzleType}
              rotations={tileRotations}
              onRotationChange={handleRotationChange}
              jigsawBoard={jigsawBoard}
              jigsawTray={jigsawTray}
              onJigsawDrop={handleJigsawDrop}
              onJigsawToTray={handleMoveToTray}
              renderFrame={(board) => (
                <div className="flex flex-col gap-3 md:flex-row md:gap-4">
                  <ViewPicker value={visMode} onChange={setVisMode} />
                  <div className="board-width min-w-0 space-y-3">
                    <MapSheet bbox={bbox}>{board}</MapSheet>
                    <ScaleBar boardKm={FIXED_RADIUS_KM * 2} />
                    <IndexLegend config={VISUALIZATION_MODES[visMode]} />
                  </div>
                </div>
              )}
            />
          ) : (
            // The indent matches the view picker's column, so the board keeps its left edge when it loads.
            <div className="md:pl-32">
              <div className="board-width">
                <MapSheet bbox={bbox}>
                  <div className="relative flex aspect-square flex-col items-center justify-center gap-6 overflow-hidden bg-well">
                    <Logo theme={theme} className="h-auto w-2/5" />
                    <p role="status" className="px-6 text-center text-muted">
                      {isLoading ? 'Loading the satellite image…' : 'No image loaded.'}
                    </p>
                    {isLoading && <div className="scanline" />}
                  </div>
                </MapSheet>
              </div>
            </div>
          )}
        </div>

        <aside aria-label="Puzzle settings" className="space-y-5 border-t border-ink pt-5 lg:col-start-2 lg:row-start-2 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <Segmented label="Puzzle type" options={PUZZLE_TYPES} value={puzzleType} disabled={isLoading} onChange={handlePuzzleTypeChange} />
          <Segmented label="Grid size" options={GRID_SIZES} value={difficulty} disabled={isLoading} onChange={handleDifficultyChange} />

          {!isPicking && (
            <div className="space-y-2">
              <button type="button" className="btn btn-primary" onClick={handleNext} disabled={isLoading && mode === GameMode.RANDOM}>{nextLabel}</button>
              {currentImage && outcome === 'playing' && (
                <button type="button" className="btn" onClick={handleShowAnswer}>Show answer</button>
              )}
              {currentImage && outcome !== 'playing' && (
                <button type="button" className="btn" onClick={() => resetGame()}>Play this map again</button>
              )}
              <p role="status" className="text-sm text-muted">
                {outcome === 'revealed' ? 'Answer shown.' : outcome === 'solved' ? 'Solved.' : ''}
              </p>
            </div>
          )}

          {currentImage && (
            <details>
              <summary className="min-h-[44px] cursor-pointer py-2.5 font-semibold">Reference image</summary>
              <img src={currentImage} alt={`Finished satellite image of ${placeName}`} className="aspect-square w-full max-w-sm border border-ink" />
            </details>
          )}

          <details>
            <summary className="min-h-[44px] cursor-pointer py-2.5 font-semibold">How to play</summary>
            <ul className="max-w-prose space-y-2 text-sm">
              {HOW_TO_PLAY[puzzleType].map((line) => <li key={line}>{line}</li>)}
            </ul>
          </details>

          <p className="text-sm text-muted">
            Contains modified Copernicus Sentinel data, served by Microsoft Planetary Computer.
          </p>
        </aside>
      </main>

      {showWinDialog && (
        <WinDialog
          placeName={placeName}
          capturedAt={mosaicData?.dateString ?? ''}
          nextLabel={nextLabel}
          onNext={handleNext}
          onClose={() => setShowWinDialog(false)}
        />
      )}
    </div>
  );
};

export default App;
