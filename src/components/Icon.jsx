// One consistent line-icon set: 24px grid, 1.8 stroke, round caps.
// Drawn here rather than pulled from a library to keep the bundle small.

const PATHS = {
  today: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <path d="M9 14.5l2 2 4-4" />
    </>
  ),
  progress: (
    <>
      <path d="M4 19.5h16" />
      <path d="M5 15.5l4.5-4.5 3.5 3 6-7" />
      <path d="M15.5 7H19v3.5" />
    </>
  ),
  library: (
    // An open reference book.
    <>
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z" />
      <path d="M12 6.5V20" />
    </>
  ),
  stack: (
    // A vial: cap, shoulder, body with a fill line.
    <>
      <path d="M9 3h6v3H9z" />
      <path d="M9.5 6v2.2L7.5 10.5V19a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2v-8.5l-2-2.3V6" />
      <path d="M7.5 14h9" />
    </>
  ),
  sites: (
    // Torso outline with a marked site.
    <>
      <path d="M8 3.5c-1.8 1.4-2.6 3.6-2.3 6.4.3 2.6-.6 5.2-.9 7.6-.2 1.7.9 3 2.7 3h9c1.8 0 2.9-1.3 2.7-3-.3-2.4-1.2-5-.9-7.6.3-2.8-.5-5-2.3-6.4" />
      <circle cx="14.5" cy="13.5" r="2" />
    </>
  ),
  settings: (
    // A gear, so Settings (and backup) reads as settings, not a filter.
    <>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  food: (
    // A bowl with steam: food, not a specific diet.
    <>
      <path d="M3.5 11.5h17c0 4.4-3.8 8-8.5 8s-8.5-3.6-8.5-8z" />
      <path d="M9 8.5c-.8-1 .8-2 0-3M12.5 8.5c-.8-1 .8-2 0-3M16 8.5c-.8-1 .8-2 0-3" />
    </>
  ),
  scan: (
    <>
      <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
      <path d="M8 8.5v7M11 8.5v7M13.5 8.5v7M16 8.5v7" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  // Meals: a cup, a sandwich, a plate with cutlery, an apple.
  mealBreakfast: (
    <>
      <path d="M4.5 8.5h11v6a4.5 4.5 0 0 1-4.5 4.5h-2a4.5 4.5 0 0 1-4.5-4.5z" />
      <path d="M15.5 10h1.5a2.5 2.5 0 0 1 0 5h-1.8" />
      <path d="M8 3.5c-.7.9.7 1.6 0 2.5M11.5 3.5c-.7.9.7 1.6 0 2.5" />
    </>
  ),
  mealLunch: (
    <>
      <path d="M4 10.5c0-3 3.6-5.5 8-5.5s8 2.5 8 5.5z" />
      <path d="M3.5 13.5h17" />
      <path d="M4.5 16.5h15v.5a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 17z" />
    </>
  ),
  mealDinner: (
    <>
      <circle cx="12" cy="13" r="6" />
      <circle cx="12" cy="13" r="3" />
      <path d="M3 4v5.5M3 9.5V20M21 4c-1.5 1-2 3-2 5.5h2M21 9.5V20" />
    </>
  ),
  mealSnack: (
    <>
      <path d="M12 8c-1.5-1.2-4.5-1.5-6 .5-1.8 2.4-1 7 1.5 10 1.3 1.6 3 1.8 4.5.8 1.5 1 3.2.8 4.5-.8 2.5-3 3.3-7.6 1.5-10-1.5-2-4.5-1.7-6-.5z" />
      <path d="M12 8c0-2 .8-3.5 2.5-4.5" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3.5" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5A2 2 0 0 1 6 6.5h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  pencil: (
    <>
      <path d="M15.5 4.5l4 4L9 19H5v-4z" />
      <path d="M13 7l4 4" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8z" />
      <path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </>
  ),
  chevronLeft: <path d="M14.5 5.5L8 12l6.5 6.5" />,
  chevronDown: <path d="M6.5 9.5L12 15l5.5-5.5" />,
  check: <path d="M5.5 12.5l4 4 9-9" />,
  send: <path d="M12 19V5.5M6 11l6-6 6 6" />,
  chevronRight: <path d="M9.5 5.5L16 12l-6.5 6.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  trash: (
    <>
      <path d="M4.5 6.5h15M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7" />
      <path d="M6.5 6.5l.8 12.2c.1 1 .9 1.8 1.9 1.8h5.6c1 0 1.8-.8 1.9-1.8l.8-12.2" />
      <path d="M10.2 10.5v6M13.8 10.5v6" />
    </>
  ),
};

export default function Icon({ name, size = 24, className = "" }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
