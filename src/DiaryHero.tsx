import { useId } from 'react';
import type { DiaryPeriod, WeatherSnapshot } from '../shared/weather';

export function DiaryWeatherBadge({ weather }: { weather: WeatherSnapshot | null }) {
  const weatherLabel = weather ? `${weather.label} ${weather.temperatureC}°` : '天气更新中';
  const visualWeatherLabel = weather?.label === '晴间多云' ? '多云' : weather?.label;
  const weatherEmoji = weather?.icon || '🌡️';
  return <div className="diary-weather" aria-label={`${weatherLabel}，${weather?.location || '浙江省 · 杭州市余杭区'}`} title={weather?.stale ? '当前显示最近一次天气' : undefined}>
    <span><i className="diary-weather-symbol" aria-hidden="true">{weatherEmoji}</i><b>{weather ? `${visualWeatherLabel} ${weather.temperatureC}°` : '天气更新中'}</b></span>
  </div>;
}

const MOTION_THEME_BY_BACKGROUND: Record<string, string> = {
  'hero-winter-tea': 'winter-tea',
  'hero-seaside-park': 'seaside-park',
  'hero-yarn-corner': 'yarn-corner',
  'hero-west-lake': 'west-lake',
  'hero-nutshell-village': 'nutshell-village',
  'hero-pixel-farm': 'pixel-farm',
  'hero-glass-park': 'glass-park',
  'hero-moon-camp': 'moon-camp',
  'hero-jiangnan-market': 'jiangnan-market',
  'hero-desert-oasis': 'desert-oasis',
  'hero-dino-museum': 'dino-museum',
  'hero-midsummer-dream': 'midsummer-dream',
  'hero-bamboo-court': 'bamboo-court',
  'hero-basic-shapes': 'basic-shapes',
  'hero-block-factory': 'block-factory',
  'hero-immortal-gate': 'immortal-gate',
  'hero-fruit-cake': 'fruit-cake',
  'hero-candy-workshop': 'fruit-cake',
  'hero-forest-press': 'forest-press',
  'hero-shop': 'shop',
  'hero-arcane': 'arcane',
  'hero-ocean': 'ocean',
};

function DinoMuseumMotion({ period }: { period: DiaryPeriod }) {
  return <svg className={`dino-museum-motion dino-museum-motion-${period}`} viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    {period === 'morning' && <>
      <path className="dino-museum-motion-primary" d="M745 -20 L1015 -20 L900 340 L690 340 Z" />
      <g className="dino-museum-motion-secondary"><circle cx="785" cy="105" r="5" /><circle cx="845" cy="164" r="3" /><circle cx="914" cy="91" r="4" /></g>
    </>}
    {period === 'daytime' && <>
      <path className="dino-museum-motion-primary" d="M795 -20 L1005 -20 L918 350 L748 350 Z" />
      <g className="dino-museum-motion-secondary"><circle cx="792" cy="126" r="4" /><circle cx="852" cy="194" r="3" /><circle cx="943" cy="143" r="5" /></g>
    </>}
    {period === 'evening' && <>
      <ellipse className="dino-museum-motion-primary" cx="842" cy="229" rx="174" ry="126" />
      <g className="dino-museum-motion-secondary"><circle cx="770" cy="214" r="4" /><circle cx="857" cy="167" r="3" /><circle cx="938" cy="241" r="5" /></g>
    </>}
    {period === 'night' && <>
      <path className="dino-museum-motion-primary" d="M1055 148 L1055 278 L746 351 L760 83 Z" />
      <g className="dino-museum-motion-secondary"><circle cx="792" cy="118" r="4" /><circle cx="861" cy="175" r="3" /><circle cx="929" cy="107" r="5" /><circle cx="817" cy="268" r="3" /></g>
    </>}
  </svg>;
}

function DesertOasisMotion({ period }: { period: DiaryPeriod }) {
  return <svg className={`desert-oasis-motion desert-oasis-motion-${period}`} viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    {period === 'morning' && <>
      <path className="desert-oasis-motion-primary" d="M720 333 C790 318 866 350 944 329 C986 318 1022 321 1060 333" />
      <g className="desert-oasis-motion-secondary"><path d="M899 116 C916 99 930 88 943 67" /><path d="M958 149 C978 133 991 117 998 94" /></g>
    </>}
    {period === 'daytime' && <>
      <path className="desert-oasis-motion-primary" d="M707 338 C786 317 866 339 944 322 C995 311 1035 317 1070 326" />
      <g className="desert-oasis-motion-secondary"><circle cx="824" cy="304" r="4" /><circle cx="887" cy="287" r="3" /><circle cx="954" cy="310" r="5" /></g>
    </>}
    {period === 'evening' && <>
      <ellipse className="desert-oasis-motion-primary" cx="908" cy="256" rx="105" ry="88" />
      <g className="desert-oasis-motion-secondary"><circle cx="832" cy="179" r="3" /><circle cx="954" cy="154" r="4" /></g>
    </>}
    {period === 'night' && <>
      <ellipse className="desert-oasis-motion-primary" cx="899" cy="246" rx="96" ry="80" />
      <g className="desert-oasis-motion-secondary"><path d="M755 345 C820 330 883 354 944 337 C982 326 1017 330 1055 342" /><circle cx="994" cy="109" r="3" /></g>
    </>}
  </svg>;
}

function JiangnanMarketMotion({ period }: { period: DiaryPeriod }) {
  return <svg className={`jiangnan-market-motion jiangnan-market-motion-${period}`} viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    {period === 'morning' && <>
      <path className="jiangnan-market-motion-primary" d="M706 351 C782 333 852 361 926 341 C977 327 1021 333 1064 347" />
      <g className="jiangnan-market-motion-secondary"><path d="M914 77 L916 137" /><path d="M978 61 L980 128" /></g>
    </>}
    {period === 'daytime' && <>
      <path className="jiangnan-market-motion-primary" d="M699 342 C777 326 846 350 916 334 C969 322 1019 327 1068 340" />
      <g className="jiangnan-market-motion-secondary"><path d="M927 71 C943 62 961 63 977 73" /><path d="M988 89 C1004 79 1020 81 1035 91" /></g>
    </>}
    {period === 'evening' && <>
      <g className="jiangnan-market-motion-primary"><ellipse cx="893" cy="195" rx="68" ry="62" /><ellipse cx="1010" cy="169" rx="50" ry="47" /></g>
      <path className="jiangnan-market-motion-secondary" d="M760 350 C827 333 883 359 944 340 C985 328 1025 333 1065 347" />
    </>}
    {period === 'night' && <>
      <g className="jiangnan-market-motion-primary"><ellipse cx="773" cy="202" rx="104" ry="86" /><ellipse cx="932" cy="185" rx="72" ry="64" /></g>
      <path className="jiangnan-market-motion-secondary" d="M670 354 C746 333 818 363 891 341 C951 323 1006 331 1064 348" />
    </>}
  </svg>;
}

function PixelFarmMotion({ period }: { period: DiaryPeriod }) {
  return <svg className={`pixel-farm-motion pixel-farm-motion-${period}`} viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
    {period === 'morning' && <>
      <rect className="pixel-farm-motion-primary" x="705" y="348" width="4" height="4" />
      <rect className="pixel-farm-motion-secondary" x="854" y="369" width="4" height="4" />
    </>}
    {period === 'daytime' && <>
      <rect className="pixel-farm-motion-primary" x="821" y="198" width="3" height="3" />
      <rect className="pixel-farm-motion-secondary" x="847" y="214" width="3" height="3" />
    </>}
    {period === 'evening' && <>
      <path className="pixel-farm-motion-primary" d="M560 394 h37 v3 h-37z M575 402 h24 v3 h-24z" />
      <path className="pixel-farm-motion-secondary" d="M589 378 h26 v3 h-26z M601 387 h17 v3 h-17z" />
    </>}
    {period === 'night' && <>
      <path className="pixel-farm-motion-primary" d="M690 164 h19 v16 h-19z M716 164 h16 v16 h-16z M690 186 h19 v14 h-19z M716 186 h16 v14 h-16z M690 207 h19 v15 h-19z M716 207 h16 v15 h-16z" />
      <rect className="pixel-farm-motion-secondary" x="581" y="295" width="3" height="3" />
    </>}
  </svg>;
}

function GlassParkMotion({ period }: { period: DiaryPeriod }) {
  // 环境反光而非活动部件；与背景使用相同 cover 坐标，避免跨端漂移。
  return <svg className={`glass-park-motion glass-park-motion-${period}`} viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <path className="glass-park-motion-primary" d="M748 32 L805 32 L937 368 L851 368 Z" />
    <ellipse className="glass-park-motion-secondary" cx="847" cy="281" rx="128" ry="87" />
  </svg>;
}

function MoonCampMotion({ period }: { period: DiaryPeriod }) {
  return <svg className={`moon-camp-motion moon-camp-motion-${period}`} viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    {period === 'morning' && <>
      <path className="moon-camp-motion-primary" d="M590 174 L590 258 M590 185 L632 199 L590 213 Z" />
      <circle className="moon-camp-motion-secondary" cx="758" cy="391" r="11" />
    </>}
    {period === 'daytime' && <>
      <g className="moon-camp-motion-primary"><circle cx="626" cy="405" r="27" /><circle cx="722" cy="405" r="27" /></g>
      <path className="moon-camp-motion-secondary" d="M932 256 L982 213 L1012 256" />
    </>}
    {period === 'evening' && <>
      <g className="moon-camp-motion-primary"><circle cx="490" cy="350" r="8" /><circle cx="780" cy="347" r="8" /><circle cx="1058" cy="350" r="8" /></g>
      <path className="moon-camp-motion-secondary" d="M630 294 C664 286 706 288 744 300" />
    </>}
    {period === 'night' && <>
      <g className="moon-camp-motion-primary"><circle cx="577" cy="218" r="20" /><circle cx="577" cy="218" r="33" /></g>
      <ellipse className="moon-camp-motion-secondary" cx="824" cy="319" rx="96" ry="63" />
    </>}
  </svg>;
}

function SeasideParkMotion({ period }: { period: DiaryPeriod }) {
  return <svg className="seaside-park-motion" viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    {period === 'morning' && <><ellipse className="seaside-park-light" cx="965" cy="244" rx="32" ry="42" /><path className="seaside-park-water" d="M158 335h29 M171 342h17 M218 311h25" /></>}
    {period === 'daytime' && <><ellipse className="seaside-park-light" cx="619" cy="325" rx="50" ry="9" /><path className="seaside-park-water" d="M270 239h23 M282 244h16 M355 224h24" /></>}
    {period === 'evening' && <><g className="seaside-park-light"><circle cx="933" cy="153" r="12" /><circle cx="934" cy="230" r="8" /></g><path className="seaside-park-water" d="M173 304h36 M185 311h20 M153 325h26" /></>}
    {period === 'night' && <><ellipse className="seaside-park-light seaside-park-rim" cx="784" cy="150" rx="123" ry="128" /><path className="seaside-park-water" d="M629 402h28 M642 409h17 M729 424h27" /></>}
  </svg>;
}

function SeasideParkDayWeather({ weather }: { weather: WeatherSnapshot | null }) {
  const clipId = useId();
  const kind = weather?.kind;
  const overlay = kind === 'rain' || kind === 'thunder' ? 'rain-glass' : kind === 'snow' ? 'snow-depth' : null;
  if (!overlay) return null;
  return <svg className="seaside-park-weather" viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs><clipPath id={clipId}><path d="M0 0H450V216L380 432H0Z" /></clipPath></defs>
    <g clipPath={`url(#${clipId})`}><image href={`/hero/weather/shared/overlays/${overlay}.webp`} x="0" y="-6" width="1080" height="448" preserveAspectRatio="none" /></g>
  </svg>;
}

function YarnCornerWindowWeather({ period, weather }: { period: DiaryPeriod; weather: WeatherSnapshot | null }) {
  const clipId = useId();
  const kind = weather?.kind;
  const overlay = kind === 'rain' || kind === 'thunder' ? 'rain-glass' : kind === 'snow' ? 'snow-depth' : kind === 'fog' ? 'fog-veil' : kind === 'cloudy' || kind === 'overcast' ? 'cloud-wisp' : null;
  if (!overlay) return null;
  return <svg className="yarn-corner-window-weather" viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs><clipPath id={clipId}>
      {period === 'daytime' ? <path d="M675 0h270v88H675z M961 0h95v115h-95z" /> : <path d="M843 0h91v14h-91z M947 0h92v14h-92z M843 24h91v70h-91z M947 24h92v73h-92z" />}
    </clipPath></defs>
    <g clipPath={`url(#${clipId})`}><image href={`/hero/weather/shared/overlays/${overlay}.webp`} x="640" y="-8" width="440" height="180" preserveAspectRatio="none" /></g>
  </svg>;
}

// Positions use the same 1080 × 432 center crop as the tea cottage backgrounds.
const WINTER_TEA_SCENES = {
  morning: { steam: 'M651 245c-6-9 9-14 1-23s-13-15-5-24', light: [646, 52, 37, 43], outdoors: 'M801 0H986V150L959 141L930 139L910 122L880 119L858 146L856 238L800 226Z' },
  daytime: { steam: 'M680 205c7-11-12-18-8-30s13-16 7-30', light: [688, 359, 29, 14], outdoors: 'M742 62L928 15H1080V249L1009 240L997 182L965 157L908 167L874 146L828 163L797 219H742Z' },
  evening: { steam: 'M708 204c13-4 2-15 12-21s10-11 7-16', light: [1028, 231, 36, 42], outdoors: 'M965 28L1067 15V159H963Z M909 66H948V126H909Z' },
  night: { steam: 'M659 291c7-9-8-13-5-22s8-13 2-20', light: [729, 238, 42, 15], outdoors: 'M800 16L984 11V183L800 176Z M1000 38H1031V148H1000Z' },
} satisfies Record<DiaryPeriod, { steam: string; light: [number, number, number, number]; outdoors: string }>;

function WinterTeaScene({ period, weather }: { period: DiaryPeriod; weather: WeatherSnapshot | null }) {
  const clipId = useId();
  const glowId = useId();
  const scene = WINTER_TEA_SCENES[period];
  const [cx, cy, rx, ry] = scene.light;
  const kind = weather?.kind;
  const overlay = kind === 'snow' ? 'snow-depth'
    : kind === 'rain' || kind === 'thunder' ? 'rain-glass'
    : kind === 'fog' ? 'fog-veil'
    : kind === 'cloudy' || kind === 'overcast' ? 'cloud-wisp'
    : null;

  return <svg className="winter-tea-scene" viewBox="0 0 1080 432" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <clipPath id={clipId}><path d={scene.outdoors} /></clipPath>
      <radialGradient id={glowId}><stop stopColor="#ffd299" /><stop offset="100%" stopColor="#ffd299" stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse className="winter-tea-glow" cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${glowId})`} />
    <path className="winter-tea-steam" d={scene.steam} />
    {overlay && <g clipPath={`url(#${clipId})`}>
      <image className="winter-tea-precipitation" href={`/hero/weather/shared/overlays/${overlay}.webp`} y="-10" width="1080" height="452" preserveAspectRatio="none" />
    </g>}
  </svg>;
}

function WestLakeNightMotion() {
  return <svg className="west-lake-night-motion" viewBox="0 0 1080 432" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <g className="west-lake-night-lamps"><circle cx="775" cy="313" r="8" /><circle cx="869" cy="289" r="4" /><circle cx="943" cy="274" r="3" /></g>
    <path className="west-lake-night-water" d="M632 377h31 M640 382h19 M768 408h18" />
  </svg>;
}

export function DiaryHeroLayer({ period, weather, background }: { period: DiaryPeriod; weather: WeatherSnapshot | null; background: string }) {
  const periodMark = { morning: '晨', daytime: '昼', evening: '暮', night: '夜' }[period];
  const motionTheme = MOTION_THEME_BY_BACKGROUND[background];
  return <div className={`diary-scene diary-${period} weather-${weather?.kind || 'unknown'}`} aria-hidden="true">
      <i className="diary-paper-grain" />
      <i className="diary-washi" />
      <i className="diary-stars" />
      <i className="diary-birds" />
      <i className="diary-sun-moon" />
      <i className="diary-cloud diary-cloud-one" />
      <i className="diary-cloud diary-cloud-two" />
      <i className="diary-hill diary-hill-one" />
      <i className="diary-hill diary-hill-two" />
      <i className="diary-rain" />
      <i className="diary-fog" />
      <i className="diary-snow diary-snow-one" />
      <i className="diary-snow diary-snow-two" />
      {motionTheme === 'pixel-farm' && <PixelFarmMotion period={period} />}
      {motionTheme === 'winter-tea' && <WinterTeaScene period={period} weather={weather} />}
      {motionTheme === 'seaside-park' && <SeasideParkMotion period={period} />}
      {motionTheme === 'seaside-park' && period === 'daytime' && <SeasideParkDayWeather weather={weather} />}
      {motionTheme === 'yarn-corner' && (period === 'daytime' || period === 'night') && <YarnCornerWindowWeather period={period} weather={weather} />}
      {motionTheme === 'west-lake' && period === 'night' && <WestLakeNightMotion />}
      {motionTheme === 'glass-park' && <GlassParkMotion period={period} />}
      {motionTheme === 'moon-camp' && <MoonCampMotion period={period} />}
      {motionTheme === 'dino-museum' && <DinoMuseumMotion period={period} />}
      {motionTheme === 'desert-oasis' && <DesertOasisMotion period={period} />}
      {motionTheme === 'jiangnan-market' && <JiangnanMarketMotion period={period} />}
      {motionTheme && !(motionTheme === 'west-lake' && period === 'night') && !['winter-tea', 'seaside-park', 'pixel-farm', 'glass-park', 'moon-camp', 'dino-museum', 'desert-oasis', 'jiangnan-market'].includes(motionTheme) && <div className={`${motionTheme}-motion ${motionTheme}-motion-${period}`}>
        <i className={`${motionTheme}-motion-primary`} />
        <i className={`${motionTheme}-motion-secondary`} />
        {motionTheme === 'shop' && <i className="shop-motion-accent" />}
      </div>}
      <span className="diary-period-mark">{periodMark}</span>
      <span className="diary-day-stamp">TODAY</span>
  </div>;
}
