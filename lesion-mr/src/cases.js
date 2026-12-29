// Six teaching cases painted onto the synthetic phantom.
// Coordinates are in mm (x right->left, y anterior->posterior, z inferior->superior).
// HU values per lesion component: [non-contrast, arterial, portal venous, delayed].
import { L } from './phantom.js';
import { C } from './heart.js';

export const CASES = [
  {
    id: 1, organ: 'liver', short: 'HCC',
    title: { en: 'Hepatocellular carcinoma', zh: '肝細胞癌 (Hepatocellular carcinoma, HCC)' },
    location: { en: 'Liver, segment 8', zh: '肝臟第 8 節 (segment 8)' },
    lesions: [{ c: [106, 86, 190], r: 17, pattern: 'shell', th: 0.86, amp: 0.07 }],
    hu: { [L.LES_A]: [48, 135, 92, 78], [L.LES_B]: [50, 110, 150, 150] },
    components: [
      { label: L.LES_A, name: { en: 'Tumor', zh: '腫瘤 (tumor)' } },
      { label: L.LES_B, name: { en: 'Capsule', zh: '包膜 (capsule)' } },
    ],
    ref: { label: L.LIVER, name: { en: 'Liver', zh: '肝實質 (liver)' } },
    findings: {
      en: [
        'Arterial phase: the whole nodule enhances more than liver (nonrim arterial phase hyperenhancement, APHE).',
        'Portal venous and delayed phases: the nodule becomes darker than liver (washout).',
        'A thin enhancing rim appears on the later phases (capsule).',
      ],
      zh: [
        '動脈期：整顆結節比肝實質亮，即非環狀動脈期顯影 (nonrim arterial phase hyperenhancement, APHE)。',
        '門脈期與延遲期：結節變得比肝實質暗，即廓清 (washout)。',
        '後期相出現一圈薄而平滑的顯影環，即包膜 (capsule)。',
      ],
    },
    pearl: {
      en: 'APHE with washout and capsule is the classic pattern of HCC in a patient at risk. Scroll the phases and watch the lesion flip from bright to dark.',
      zh: 'APHE 加上廓清與包膜，是高風險病人典型的 HCC 表現。切換期相，可以看到病灶由亮轉暗。',
    },
    markers: [],
  },
  {
    id: 2, organ: 'liver', short: 'Hemangioma',
    title: { en: 'Cavernous hemangioma', zh: '海綿狀血管瘤 (Cavernous hemangioma)' },
    location: { en: 'Liver, segment 7', zh: '肝臟第 7 節 (segment 7)' },
    lesions: [{ c: [80, 165, 172], r: 22, pattern: 'hemangioma', amp: 0.06 }],
    hu: { [L.LES_A]: [40, 42, 62, 130], [L.LES_B]: [40, 250, 176, 135], [L.LES_C]: [40, 46, 168, 135] },
    components: [
      { label: L.LES_B, name: { en: 'Peripheral nodules', zh: '周邊結節 (peripheral nodules)' } },
      { label: L.LES_C, name: { en: 'Middle zone', zh: '中間區 (middle zone)' } },
      { label: L.LES_A, name: { en: 'Center', zh: '中央 (center)' } },
    ],
    ref: { label: L.AORTA, name: { en: 'Aorta', zh: '主動脈 (aorta)' } },
    findings: {
      en: [
        'Arterial phase: discontinuous nodular enhancement at the edge, as bright as the aorta.',
        'Portal venous phase: enhancement spreads toward the center (centripetal fill-in).',
        'Delayed phase: the lesion is filled in and stays as bright as the blood pool.',
      ],
      zh: [
        '動脈期：邊緣出現不連續的結節狀顯影，亮度與主動脈 (aorta) 相當。',
        '門脈期：顯影向中央擴展，即向心性填充 (centripetal fill-in)。',
        '延遲期：病灶填滿，亮度與血池 (blood pool) 一致。',
      ],
    },
    pearl: {
      en: 'The enhancing parts follow the blood pool on every phase. Compare the peripheral nodules with the aorta, phase by phase.',
      zh: '顯影的部分在每一期都跟著血池走。逐期比較周邊結節與主動脈 (aorta) 的亮度，就能看出來。',
    },
    markers: [],
  },
  {
    id: 3, organ: 'liver', short: 'Met',
    title: { en: 'Colorectal liver metastases', zh: '大腸直腸癌肝轉移 (Colorectal liver metastases)' },
    location: { en: 'Liver, both lobes, 5 lesions', zh: '肝臟兩葉，共 5 顆' },
    lesions: [
      { c: [70, 110, 140], r: 13, pattern: 'shell', th: 0.68 },
      { c: [116, 148, 185], r: 9, pattern: 'shell', th: 0.66 },
      { c: [150, 70, 180], r: 11, pattern: 'shell', th: 0.68 },
      { c: [205, 88, 160], r: 8, pattern: 'shell', th: 0.64 },
      { c: [56, 138, 140], r: 7, pattern: 'shell', th: 0.62 },
    ],
    hu: { [L.LES_A]: [32, 40, 55, 60], [L.LES_B]: [38, 88, 96, 90] },
    components: [
      { label: L.LES_B, name: { en: 'Rim', zh: '邊緣 (rim)' } },
      { label: L.LES_A, name: { en: 'Core', zh: '中央 (core)' } },
    ],
    ref: { label: L.LIVER, name: { en: 'Liver', zh: '肝實質 (liver)' } },
    findings: {
      en: [
        'Several low-attenuation lesions in both lobes.',
        'Arterial phase: a continuous enhancing rim around each lesion.',
        'Portal venous phase: the lesions are clearly darker than liver. This is the best phase for counting them.',
      ],
      zh: [
        '兩葉有多顆低密度病灶。',
        '動脈期：每顆病灶周圍有連續的環狀顯影 (rim enhancement)。',
        '門脈期：病灶明顯比肝實質暗，是計算顆數最清楚的一期。',
      ],
    },
    pearl: {
      en: 'Count the lesions and note which hepatic veins and portal branches each one sits next to. That relationship decides what can be resected.',
      zh: '數清楚顆數，並記下每顆病灶緊鄰哪一條肝靜脈 (hepatic vein) 與門脈分支 (portal branch)；這個關係決定能不能切除。',
    },
    markers: [],
  },
  {
    id: 4, organ: 'liver', short: 'iCCA',
    title: { en: 'Intrahepatic cholangiocarcinoma, mass-forming', zh: '肝內膽管癌，腫塊形成型 (Mass-forming intrahepatic cholangiocarcinoma)' },
    location: { en: 'Liver, segment 4, with a satellite nodule', zh: '肝臟第 4 節 (segment 4)，合併一顆衛星結節 (satellite nodule)' },
    lesions: [
      { c: [146, 78, 160], r: 25, pattern: 'shell', th: 0.72, amp: 0.13 },
      { c: [118, 52, 160], r: 6, pattern: 'shell', th: 0.6, satellite: true },
    ],
    hu: { [L.LES_A]: [36, 45, 76, 122], [L.LES_B]: [40, 106, 110, 100] },
    components: [
      { label: L.LES_B, name: { en: 'Periphery', zh: '周邊 (periphery)' } },
      { label: L.LES_A, name: { en: 'Center', zh: '中央 (center)' } },
    ],
    ref: { label: L.LIVER, name: { en: 'Liver', zh: '肝實質 (liver)' } },
    findings: {
      en: [
        'Arterial phase: enhancement only at the rim of the mass.',
        'Delayed phase: the center gradually enhances and ends up brighter than liver, because of fibrous stroma.',
        'The left portal vein runs through the mass (encasement), and the middle hepatic vein is in contact with it.',
      ],
      zh: [
        '動脈期：只有腫塊邊緣顯影 (rim APHE)。',
        '延遲期：中央逐漸顯影，最後比肝實質亮，原因是纖維基質 (fibrous stroma)。',
        '左門靜脈 (left portal vein) 穿過腫塊，即血管包覆 (encasement)；中肝靜脈 (middle hepatic vein) 與腫塊相貼。',
      ],
    },
    pearl: {
      en: 'Rim enhancement followed by delayed central enhancement is a targetoid pattern. It points away from HCC and toward cholangiocarcinoma.',
      zh: '先環狀顯影、再中央延遲顯影，是標靶狀 (targetoid) 表現，比較像膽管癌而不是 HCC。',
    },
    markers: [{ pos: [160, 90, 162], text: { en: 'Left portal vein encased', zh: '左門靜脈被包覆' } }],
  },
  {
    id: 5, organ: 'liver', short: 'Cyst',
    title: { en: 'Simple hepatic cyst', zh: '單純性肝囊腫 (Simple hepatic cyst)' },
    location: { en: 'Liver, segment 5/6', zh: '肝臟第 5、6 節交界 (segment 5/6)' },
    lesions: [{ c: [76, 108, 120], r: 20, pattern: 'plain', amp: 0.02 }],
    hu: { [L.LES_A]: [8, 8, 9, 9] },
    components: [{ label: L.LES_A, name: { en: 'Cyst', zh: '囊腫 (cyst)' } }],
    ref: { label: L.LIVER, name: { en: 'Liver', zh: '肝實質 (liver)' } },
    findings: {
      en: [
        'Round, sharply defined, water attenuation (about 0 to 15 HU).',
        'No visible wall and no septa.',
        'No enhancement on any phase.',
      ],
      zh: [
        '圓形、邊界清楚，水樣密度（約 0 到 15 HU）。',
        '看不到囊壁，也沒有隔膜 (septa)。',
        '每一期都不顯影。',
      ],
    },
    pearl: {
      en: 'Switch through the four phases: the liver changes, the cyst does not. An attenuation that stays flat is the key to the diagnosis.',
      zh: '切換四個期相：肝實質會變，囊腫不變。CT 值始終持平，就是診斷的關鍵。',
    },
    markers: [],
  },
  {
    id: 6, organ: 'kidney', short: 'RCC',
    title: { en: 'Renal cell carcinoma, clear cell type', zh: '腎細胞癌，透明細胞型 (Clear cell renal cell carcinoma)' },
    location: { en: 'Left kidney, lower pole, exophytic', zh: '左腎下極，外凸生長 (exophytic)' },
    lesions: [{ c: [260, 188, 85], r: 19, pattern: 'necrosis', amp: 0.09 }],
    overwrite: [L.KIDNEY, L.FAT, L.SINUS, L.BOWEL],
    hu: { [L.LES_A]: [25, 30, 36, 36], [L.LES_B]: [35, 172, 120, 95] },
    components: [
      { label: L.LES_B, name: { en: 'Solid part', zh: '實質部分 (solid part)' } },
      { label: L.LES_A, name: { en: 'Necrosis', zh: '壞死區 (necrosis)' } },
    ],
    ref: { label: L.KIDNEY, name: { en: 'Renal cortex', zh: '腎皮質 (renal cortex)' } },
    findings: {
      en: [
        'Exophytic mass arising from the lower pole of the left kidney.',
        'Arterial phase: strong, uneven enhancement of the solid part, close to renal cortex.',
        'Later phases: the solid part becomes darker than the kidney. The center does not enhance (necrosis).',
      ],
      zh: [
        '左腎下極向外凸出的腫塊。',
        '動脈期：實質部分強而不均勻地顯影，亮度接近腎皮質 (renal cortex)。',
        '後期相：實質部分變得比腎臟暗；中央不顯影，為壞死 (necrosis)。',
      ],
    },
    pearl: {
      en: 'Compare non-contrast with the contrast phases: a rise of 20 HU or more means the mass truly enhances. The arterial phase here stands in for the corticomedullary phase.',
      zh: '比較平掃與顯影後的數值：上升 20 HU 以上才算真的顯影。這裡的動脈期相當於皮髓質期 (corticomedullary phase)。',
    },
    markers: [],
  },
  {
    id: 7, region: 'chest', kind: 'anatomy', organ: 'myo', short: 'Heart',
    title: { en: 'Normal heart: chambers, great vessels and coronary arteries', zh: '正常心臟：腔室、大血管與冠狀動脈 (Normal cardiac anatomy)' },
    location: { en: 'Chest, contrast-enhanced cardiac CT', zh: '胸部，顯影劑心臟 CT' },
    lesions: [], hu: {}, focus: [186, 108, 122], markers: [],
    components: [
      { label: C.LVB, name: { en: 'Left ventricle', zh: '左心室 (left ventricle)' } },
      { label: C.RVB, name: { en: 'Right ventricle', zh: '右心室 (right ventricle)' } },
      { label: C.MYO, name: { en: 'Myocardium', zh: '心肌 (myocardium)' } },
    ],
    findings: {
      en: [
        'Right ventricle (RV): the most anterior chamber, directly behind the sternum.',
        'Left ventricle (LV): thick wall; it forms the apex and the left border of the heart.',
        'Left atrium (LA): the most posterior chamber; it receives the four pulmonary veins.',
        'Right atrium (RA): forms the right border; it receives the superior and inferior vena cava.',
        'The pulmonary trunk leaves the RV in front of and to the left of the ascending aorta.',
        'Coronary arteries: the RCA runs in the right atrioventricular groove. The left main divides into the LAD, in the anterior interventricular groove, and the LCx, in the left atrioventricular groove.',
      ],
      zh: [
        '右心室 (right ventricle, RV)：最靠前的腔室，就在胸骨 (sternum) 後方。',
        '左心室 (left ventricle, LV)：心肌最厚，構成心尖 (apex) 與心臟左緣。',
        '左心房 (left atrium, LA)：最靠後的腔室，接收四條肺靜脈 (pulmonary veins)。',
        '右心房 (right atrium, RA)：構成心臟右緣，接收上、下腔靜脈 (superior and inferior vena cava)。',
        '肺動脈幹 (pulmonary trunk) 由右心室發出，位在升主動脈 (ascending aorta) 的左前方。',
        '冠狀動脈 (coronary arteries)：右冠狀動脈 (RCA) 走在右房室溝；左主幹 (left main) 分成走在前室間溝的左前降支 (LAD)，以及走在左房室溝的左迴旋支 (LCx)。',
      ],
    },
    pearl: {
      en: 'In the arterial phase, timed for the coronary arteries, the left heart and the aorta are bright while the right heart has already washed out. In the later phases both sides look alike. Use the Glass view to see the chambers inside the myocardium, and Organs to see the coronary arteries on the surface.',
      zh: '動脈期配合冠狀動脈的顯影時間：左心與主動脈很亮，右心的顯影劑已經流走。之後的期相兩側亮度相近。用「透視」可以看到心肌裡面的腔室，用「器官」可以看到表面的冠狀動脈。',
    },
  },
];
