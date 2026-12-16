import mehsanaMockData from '../data/mehsana_mock_data.json';
import {
  Ward,
  Route,
  Van,
  SanitationTip,
  Staff,
  DailyQuote,
  CleanlinessDrive,
} from '../types';

export const SEED_WARDS: Ward[] = mehsanaMockData.wards as unknown as Ward[];

export const SEED_ROUTES: Route[] = mehsanaMockData.routes as unknown as Route[];

// Citizen map tracks active household collection van fleet
export const SEED_VANS: Van[] = (mehsanaMockData.vans as unknown as Van[]).filter(
  v => v.vanType !== 'bulk_waste_dumper'
);

export const SEED_STAFF: Staff[] = mehsanaMockData.staff as unknown as Staff[];

export const SEED_QUOTES: DailyQuote[] = mehsanaMockData.dailyQuotes as unknown as DailyQuote[];

export const SEED_DRIVES: CleanlinessDrive[] = mehsanaMockData.cleanlinessDrives as unknown as CleanlinessDrive[];

export const SEED_TIPS: SanitationTip[] = [
  {
    id: 'tip_01',
    icon: 'Recycle',
    badgeGu: 'ભીનો-સૂકો કચરો',
    badgeEn: 'Segregation',
    titleGu: 'લીલો ડબ્બો ભીના કચરા માટે, વાદળી ડબ્બો સૂકા કચરા માટે',
    titleEn: 'Green Bin for Wet Waste, Blue Bin for Dry Waste',
    descGu: 'શાકભાજીના છોતરાં અને બચેલું ભોજન લીલા ડબ્બામાં નાખો. પ્લાસ્ટિક, કાગળ અને બોટલ વાદળી ડબ્બામાં અલગ રાખો.',
    descEn: 'Keep vegetable peels and kitchen waste in the green bin. Put plastic, paper, and glass in the blue dry waste bin.',
    category: 'segregation',
  },
  {
    id: 'tip_02',
    icon: 'Droplets',
    badgeGu: 'ગટર સ્વચ્છતા',
    badgeEn: 'Open Gutters',
    titleGu: 'ખુલ્લી ગટરમાં ક્યારેય પ્લાસ્ટિક કે ઘન કચરો ન ફેંકો',
    titleEn: 'Never Throw Plastic or Solid Trash into Open Gutters',
    descGu: 'ગટરમાં કચરો નાખવાથી પાણી બ્લોક થઈ મચ્છરો અને ડેન્ગ્યુ-મેલેરિયાનો ઉપદ્રવ વધે છે. ચોખ્ખી ગટર એ જ તંદુરસ્તી.',
    descEn: 'Blockages in gutters cause stagnant wastewater, leading to mosquito breeding and dengue/malaria risks.',
    category: 'gutter',
  },
  {
    id: 'tip_03',
    icon: 'BellRing',
    badgeGu: 'વાન સાયરન',
    badgeEn: 'Arrival Alert',
    titleGu: 'વાન નજીક આવે એટલે તરત કચરો તૈયાર રાખો',
    titleEn: 'Keep Bins Ready When the Collection Van Enters Your Ward',
    descGu: 'તમારા મોબાઈલમાં વાન તમારા વિસ્તારથી ૫૦૦ મીટર દૂર હોય ત્યારે તરત એલર્ટ આવશે. શેરીના ખૂણે કચરો ફેંકવાનું ટાળો.',
    descEn: 'Safaai Saathi notifies you as soon as the van is within 500m of your street. Avoid dumping at road corners.',
    category: 'schedule',
  },
  {
    id: 'tip_04',
    icon: 'ShieldAlert',
    badgeGu: 'નાગરિક જાગૃતિ',
    badgeEn: 'Citizen Vigilance',
    titleGu: 'ગંદકી દેખાય તો તરત લાઈવ ફોટો પાડી ફરિયાદ કરો',
    titleEn: 'Spot a Garbage Dump? Report Instantly via Live Camera',
    descGu: 'તમારી ફરિયાદ સીધી વોર્ડ ઇન્સ્પેક્ટર અને ચીફ ઓફિસર સુધી પહોંચે છે. ૨૪ કલાકમાં ન ઉકેલાય તો આપોઆપ એસ્કેલેટ થશે.',
    descEn: 'Geo-tagged complaints route directly to the designated Inspector with 24-hour auto-escalation to Chief Officer.',
    category: 'health',
  },
];
