import { useEffect, useMemo, useRef, useState } from 'react';
import { Atom, Bookmark, BookMarked, Check, Cloud, Copy, Search, X } from 'lucide-react';

type ElementCategory =
  | 'alkali'
  | 'alkaline'
  | 'transition'
  | 'post_transition'
  | 'metalloid'
  | 'nonmetal'
  | 'halogen'
  | 'noble'
  | 'lanthanide'
  | 'actinide';

interface PeriodicElement {
  z: number;
  sym: string;
  name: string;
  mass: string;
  cat: ElementCategory;
  row: number; // visual row (1-7 main, 9 lanthanides, 10 actinides)
  col: number; // visual col (1-18)
  state: 'Solid' | 'Liquid' | 'Gas' | 'Pred. Solid';
  shells: string;
  valency: string;
}

const CATEGORY_META: Record<ElementCategory, { label: string; chip: string; cell: string }> = {
  nonmetal: { label: 'Non-metal', chip: 'bg-[#d8f3dc] text-[#1b4332] border-[#95d5b2] dark:bg-[#102e20] dark:text-[#a7f3d0] dark:border-[#34d399]/50', cell: 'bg-[#e6f7ea] border-[#95d5b2] text-[#1b4332] dark:bg-[#102e20] dark:border-[#34d399]/55 dark:text-[#a7f3d0]' },
  noble: { label: 'Noble Gas', chip: 'bg-[#e0e7ff] text-[#1e3a8a] border-[#a5b4fc] dark:bg-[#1b2247] dark:text-[#c7d2fe] dark:border-[#818cf8]/50', cell: 'bg-[#edf0ff] border-[#a5b4fc] text-[#1e3a8a] dark:bg-[#1b2247] dark:border-[#818cf8]/55 dark:text-[#c7d2fe]' },
  alkali: { label: 'Alkali Metal', chip: 'bg-[#fee2e2] text-[#7f1d1d] border-[#fca5a5] dark:bg-[#3a1618] dark:text-[#fecaca] dark:border-[#f87171]/50', cell: 'bg-[#fff0f0] border-[#fca5a5] text-[#7f1d1d] dark:bg-[#3a1618] dark:border-[#f87171]/55 dark:text-[#fecaca]' },
  alkaline: { label: 'Alkaline Earth', chip: 'bg-[#ffedd5] text-[#7c2d12] border-[#fdba74] dark:bg-[#382112] dark:text-[#fed7aa] dark:border-[#fb923c]/50', cell: 'bg-[#fff5eb] border-[#fdba74] text-[#7c2d12] dark:bg-[#382112] dark:border-[#fb923c]/55 dark:text-[#fed7aa]' },
  metalloid: { label: 'Metalloid', chip: 'bg-[#ccfbf1] text-[#134e4a] border-[#5eead4] dark:bg-[#0f3331] dark:text-[#99f6e4] dark:border-[#2dd4bf]/50', cell: 'bg-[#e8fdf9] border-[#5eead4] text-[#134e4a] dark:bg-[#0f3331] dark:border-[#2dd4bf]/55 dark:text-[#99f6e4]' },
  halogen: { label: 'Halogen', chip: 'bg-[#fef9c3] text-[#713f12] border-[#fde047] dark:bg-[#332a10] dark:text-[#fef08a] dark:border-[#facc15]/50', cell: 'bg-[#fefce8] border-[#fde047] text-[#713f12] dark:bg-[#332a10] dark:border-[#facc15]/55 dark:text-[#fef08a]' },
  post_transition: { label: 'Post-Transition', chip: 'bg-[#e2e8f0] text-[#1e293b] border-[#cbd5e1] dark:bg-[#222d3e] dark:text-[#e2e8f0] dark:border-[#64748b]/60', cell: 'bg-[#f1f5f9] border-[#cbd5e1] text-[#1e293b] dark:bg-[#222d3e] dark:border-[#64748b]/60 dark:text-[#e2e8f0]' },
  transition: { label: 'Transition Metal', chip: 'bg-[#fae8ff] text-[#581c87] border-[#e879f9]/60 dark:bg-[#321840] dark:text-[#f0abfc] dark:border-[#d946ef]/50', cell: 'bg-[#fdf4ff] border-[#e879f9]/60 text-[#581c87] dark:bg-[#321840] dark:border-[#d946ef]/55 dark:text-[#f0abfc]' },
  lanthanide: { label: 'Lanthanide', chip: 'bg-[#fce7f3] text-[#831843] border-[#f9a8d4] dark:bg-[#3a162b] dark:text-[#fbcfe8] dark:border-[#f472b6]/50', cell: 'bg-[#fdf2f8] border-[#f9a8d4] text-[#831843] dark:bg-[#3a162b] dark:border-[#f472b6]/55 dark:text-[#fbcfe8]' },
  actinide: { label: 'Actinide', chip: 'bg-[#f5ebd7] dark:bg-[#231f17] text-[#641c32] dark:text-[#f4a4b8] border-[#d4af61] dark:border-[#f0c96e]/55', cell: 'bg-[#faf2e3] dark:bg-[#1e1b15] border-[#d4af61] dark:border-[#f0c96e]/55 text-[#641c32] dark:text-[#f4a4b8]' },
};

// Complete compact 118-element tuple: [z, sym, name, mass, cat, row, col, state, shells, valency]
const RAW_ELEMENTS: [number, string, string, string, ElementCategory, number, number, 'Solid' | 'Liquid' | 'Gas' | 'Pred. Solid', string, string][] = [
  [1,'H','Hydrogen','1.008','nonmetal',1,1,'Gas','1','1'],
  [2,'He','Helium','4.003','noble',1,18,'Gas','2','0'],
  [3,'Li','Lithium','6.941','alkali',2,1,'Solid','2, 1','1'],
  [4,'Be','Beryllium','9.012','alkaline',2,2,'Solid','2, 2','2'],
  [5,'B','Boron','10.81','metalloid',2,13,'Solid','2, 3','3'],
  [6,'C','Carbon','12.01','nonmetal',2,14,'Solid','2, 4','4'],
  [7,'N','Nitrogen','14.01','nonmetal',2,15,'Gas','2, 5','3, 5'],
  [8,'O','Oxygen','16.00','nonmetal',2,16,'Gas','2, 6','2'],
  [9,'F','Fluorine','19.00','halogen',2,17,'Gas','2, 7','1'],
  [10,'Ne','Neon','20.18','noble',2,18,'Gas','2, 8','0'],
  [11,'Na','Sodium','22.99','alkali',3,1,'Solid','2, 8, 1','1'],
  [12,'Mg','Magnesium','24.31','alkaline',3,2,'Solid','2, 8, 2','2'],
  [13,'Al','Aluminium','26.98','post_transition',3,13,'Solid','2, 8, 3','3'],
  [14,'Si','Silicon','28.09','metalloid',3,14,'Solid','2, 8, 4','4'],
  [15,'P','Phosphorus','30.97','nonmetal',3,15,'Solid','2, 8, 5','3, 5'],
  [16,'S','Sulfur','32.07','nonmetal',3,16,'Solid','2, 8, 6','2, 4, 6'],
  [17,'Cl','Chlorine','35.45','halogen',3,17,'Gas','2, 8, 7','1'],
  [18,'Ar','Argon','39.95','noble',3,18,'Gas','2, 8, 8','0'],
  [19,'K','Potassium','39.10','alkali',4,1,'Solid','2, 8, 8, 1','1'],
  [20,'Ca','Calcium','40.08','alkaline',4,2,'Solid','2, 8, 8, 2','2'],
  [21,'Sc','Scandium','44.96','transition',4,3,'Solid','2, 8, 9, 2','3'],
  [22,'Ti','Titanium','47.87','transition',4,4,'Solid','2, 8, 10, 2','2, 3, 4'],
  [23,'V','Vanadium','50.94','transition',4,5,'Solid','2, 8, 11, 2','2, 3, 4, 5'],
  [24,'Cr','Chromium','52.00','transition',4,6,'Solid','2, 8, 13, 1','2, 3, 6'],
  [25,'Mn','Manganese','54.94','transition',4,7,'Solid','2, 8, 13, 2','2, 4, 7'],
  [26,'Fe','Iron','55.85','transition',4,8,'Solid','2, 8, 14, 2','2, 3'],
  [27,'Co','Cobalt','58.93','transition',4,9,'Solid','2, 8, 15, 2','2, 3'],
  [28,'Ni','Nickel','58.69','transition',4,10,'Solid','2, 8, 16, 2','2, 3'],
  [29,'Cu','Copper','63.55','transition',4,11,'Solid','2, 8, 18, 1','1, 2'],
  [30,'Zn','Zinc','65.38','transition',4,12,'Solid','2, 8, 18, 2','2'],
  [31,'Ga','Gallium','69.72','post_transition',4,13,'Solid','2, 8, 18, 3','3'],
  [32,'Ge','Germanium','72.63','metalloid',4,14,'Solid','2, 8, 18, 4','2, 4'],
  [33,'As','Arsenic','74.92','metalloid',4,15,'Solid','2, 8, 18, 5','3, 5'],
  [34,'Se','Selenium','78.97','nonmetal',4,16,'Solid','2, 8, 18, 6','2, 4, 6'],
  [35,'Br','Bromine','79.90','halogen',4,17,'Liquid','2, 8, 18, 7','1'],
  [36,'Kr','Krypton','83.80','noble',4,18,'Gas','2, 8, 18, 8','0, 2'],
  [37,'Rb','Rubidium','85.47','alkali',5,1,'Solid','2, 8, 18, 8, 1','1'],
  [38,'Sr','Strontium','87.62','alkaline',5,2,'Solid','2, 8, 18, 8, 2','2'],
  [39,'Y','Yttrium','88.91','transition',5,3,'Solid','2, 8, 18, 9, 2','3'],
  [40,'Zr','Zirconium','91.22','transition',5,4,'Solid','2, 8, 18, 10, 2','4'],
  [41,'Nb','Niobium','92.91','transition',5,5,'Solid','2, 8, 18, 12, 1','3, 5'],
  [42,'Mo','Molybdenum','95.95','transition',5,6,'Solid','2, 8, 18, 13, 1','2, 4, 6'],
  [43,'Tc','Technetium','(98)','transition',5,7,'Solid','2, 8, 18, 13, 2','4, 7'],
  [44,'Ru','Ruthenium','101.1','transition',5,8,'Solid','2, 8, 18, 15, 1','3, 4, 8'],
  [45,'Rh','Rhodium','102.9','transition',5,9,'Solid','2, 8, 18, 16, 1','3'],
  [46,'Pd','Palladium','106.4','transition',5,10,'Solid','2, 8, 18, 18','2, 4'],
  [47,'Ag','Silver','107.9','transition',5,11,'Solid','2, 8, 18, 18, 1','1'],
  [48,'Cd','Cadmium','112.4','transition',5,12,'Solid','2, 8, 18, 18, 2','2'],
  [49,'In','Indium','114.8','post_transition',5,13,'Solid','2, 8, 18, 18, 3','3'],
  [50,'Sn','Tin','118.7','post_transition',5,14,'Solid','2, 8, 18, 18, 4','2, 4'],
  [51,'Sb','Antimony','121.8','metalloid',5,15,'Solid','2, 8, 18, 18, 5','3, 5'],
  [52,'Te','Tellurium','127.6','metalloid',5,16,'Solid','2, 8, 18, 18, 6','2, 4, 6'],
  [53,'I','Iodine','126.9','halogen',5,17,'Solid','2, 8, 18, 18, 7','1'],
  [54,'Xe','Xenon','131.3','noble',5,18,'Gas','2, 8, 18, 18, 8','0, 2, 4, 6'],
  [55,'Cs','Caesium','132.9','alkali',6,1,'Solid','2,8,18,18,8,1','1'],
  [56,'Ba','Barium','137.3','alkaline',6,2,'Solid','2,8,18,18,8,2','2'],
  [57,'La','Lanthanum','138.9','lanthanide',9,4,'Solid','2,8,18,18,9,2','3'],
  [58,'Ce','Cerium','140.1','lanthanide',9,5,'Solid','2,8,18,19,9,2','3, 4'],
  [59,'Pr','Praseodymium','140.9','lanthanide',9,6,'Solid','2,8,18,21,8,2','3'],
  [60,'Nd','Neodymium','144.2','lanthanide',9,7,'Solid','2,8,18,22,8,2','3'],
  [61,'Pm','Promethium','(145)','lanthanide',9,8,'Solid','2,8,18,23,8,2','3'],
  [62,'Sm','Samarium','150.4','lanthanide',9,9,'Solid','2,8,18,24,8,2','2, 3'],
  [63,'Eu','Europium','152.0','lanthanide',9,10,'Solid','2,8,18,25,8,2','2, 3'],
  [64,'Gd','Gadolinium','157.3','lanthanide',9,11,'Solid','2,8,18,25,9,2','3'],
  [65,'Tb','Terbium','158.9','lanthanide',9,12,'Solid','2,8,18,27,8,2','3, 4'],
  [66,'Dy','Dysprosium','162.5','lanthanide',9,13,'Solid','2,8,18,28,8,2','3'],
  [67,'Ho','Holmium','164.9','lanthanide',9,14,'Solid','2,8,18,29,8,2','3'],
  [68,'Er','Erbium','167.3','lanthanide',9,15,'Solid','2,8,18,30,8,2','3'],
  [69,'Tm','Thulium','168.9','lanthanide',9,16,'Solid','2,8,18,31,8,2','3'],
  [70,'Yb','Ytterbium','173.0','lanthanide',9,17,'Solid','2,8,18,32,8,2','2, 3'],
  [71,'Lu','Lutetium','175.0','lanthanide',9,18,'Solid','2,8,18,32,9,2','3'],
  [72,'Hf','Hafnium','178.5','transition',6,4,'Solid','2,8,18,32,10,2','4'],
  [73,'Ta','Tantalum','180.9','transition',6,5,'Solid','2,8,18,32,11,2','5'],
  [74,'W','Tungsten','183.8','transition',6,6,'Solid','2,8,18,32,12,2','4, 6'],
  [75,'Re','Rhenium','186.2','transition',6,7,'Solid','2,8,18,32,13,2','4, 7'],
  [76,'Os','Osmium','190.2','transition',6,8,'Solid','2,8,18,32,14,2','4, 8'],
  [77,'Ir','Iridium','192.2','transition',6,9,'Solid','2,8,18,32,15,2','3, 4'],
  [78,'Pt','Platinum','195.1','transition',6,10,'Solid','2,8,18,32,17,1','2, 4'],
  [79,'Au','Gold','197.0','transition',6,11,'Solid','2,8,18,32,18,1','1, 3'],
  [80,'Hg','Mercury','200.6','transition',6,12,'Liquid','2,8,18,32,18,2','1, 2'],
  [81,'Tl','Thallium','204.4','post_transition',6,13,'Solid','2,8,18,32,18,3','1, 3'],
  [82,'Pb','Lead','207.2','post_transition',6,14,'Solid','2,8,18,32,18,4','2, 4'],
  [83,'Bi','Bismuth','209.0','post_transition',6,15,'Solid','2,8,18,32,18,5','3, 5'],
  [84,'Po','Polonium','(209)','post_transition',6,16,'Solid','2,8,18,32,18,6','2, 4'],
  [85,'At','Astatine','(210)','halogen',6,17,'Solid','2,8,18,32,18,7','1'],
  [86,'Rn','Radon','(222)','noble',6,18,'Gas','2,8,18,32,18,8','0'],
  [87,'Fr','Francium','(223)','alkali',7,1,'Solid','2,8,18,32,18,8,1','1'],
  [88,'Ra','Radium','(226)','alkaline',7,2,'Solid','2,8,18,32,18,8,2','2'],
  [89,'Ac','Actinium','(227)','actinide',10,4,'Solid','2,8,18,32,18,9,2','3'],
  [90,'Th','Thorium','232.0','actinide',10,5,'Solid','2,8,18,32,18,10,2','4'],
  [91,'Pa','Protactinium','231.0','actinide',10,6,'Solid','2,8,18,32,20,9,2','4, 5'],
  [92,'U','Uranium','238.0','actinide',10,7,'Solid','2,8,18,32,21,9,2','3, 4, 5, 6'],
  [93,'Np','Neptunium','(237)','actinide',10,8,'Solid','2,8,18,32,22,9,2','3, 4, 5, 6'],
  [94,'Pu','Plutonium','(244)','actinide',10,9,'Solid','2,8,18,32,24,8,2','3, 4, 5, 6'],
  [95,'Am','Americium','(243)','actinide',10,10,'Solid','2,8,18,32,25,8,2','3'],
  [96,'Cm','Curium','(247)','actinide',10,11,'Solid','2,8,18,32,25,9,2','3'],
  [97,'Bk','Berkelium','(247)','actinide',10,12,'Solid','2,8,18,32,27,8,2','3, 4'],
  [98,'Cf','Californium','(251)','actinide',10,13,'Solid','2,8,18,32,28,8,2','3'],
  [99,'Es','Einsteinium','(252)','actinide',10,14,'Solid','2,8,18,32,29,8,2','3'],
  [100,'Fm','Fermium','(257)','actinide',10,15,'Solid','2,8,18,32,30,8,2','3'],
  [101,'Md','Mendelevium','(258)','actinide',10,16,'Solid','2,8,18,32,31,8,2','2, 3'],
  [102,'No','Nobelium','(259)','actinide',10,17,'Solid','2,8,18,32,32,8,2','2, 3'],
  [103,'Lr','Lawrencium','(266)','actinide',10,18,'Solid','2,8,18,32,32,8,3','3'],
  [104,'Rf','Rutherfordium','(267)','transition',7,4,'Solid','2,8,18,32,32,10,2','4'],
  [105,'Db','Dubnium','(268)','transition',7,5,'Solid','2,8,18,32,32,11,2','5'],
  [106,'Sg','Seaborgium','(269)','transition',7,6,'Solid','2,8,18,32,32,12,2','6'],
  [107,'Bh','Bohrium','(270)','transition',7,7,'Solid','2,8,18,32,32,13,2','7'],
  [108,'Hs','Hassium','(277)','transition',7,8,'Solid','2,8,18,32,32,14,2','8'],
  [109,'Mt','Meitnerium','(278)','transition',7,9,'Solid','2,8,18,32,32,15,2','—'],
  [110,'Ds','Darmstadtium','(281)','transition',7,10,'Solid','2,8,18,32,32,17,1','—'],
  [111,'Rg','Roentgenium','(282)','transition',7,11,'Solid','2,8,18,32,32,18,1','—'],
  [112,'Cn','Copernicium','(285)','transition',7,12,'Solid','2,8,18,32,32,18,2','2'],
  [113,'Nh','Nihonium','(286)','post_transition',7,13,'Solid','2,8,18,32,32,18,3','1, 3'],
  [114,'Fl','Flerovium','(289)','post_transition',7,14,'Solid','2,8,18,32,32,18,4','2, 4'],
  [115,'Mc','Moscovium','(290)','post_transition',7,15,'Solid','2,8,18,32,32,18,5','1, 3'],
  [116,'Lv','Livermorium','(293)','post_transition',7,16,'Solid','2,8,18,32,32,18,6','2, 4'],
  [117,'Ts','Tennessine','(294)','halogen',7,17,'Pred. Solid','2,8,18,32,32,18,7','—'],
  [118,'Og','Oganesson','(294)','noble',7,18,'Pred. Solid','2,8,18,32,32,18,8','0'],
];

const ELEMENTS: PeriodicElement[] = RAW_ELEMENTS.map(([z, sym, name, mass, cat, row, col, state, shells, valency]) => ({
  z, sym, name, mass, cat, row, col, state, shells, valency,
}));

interface FormulaItem {
  subject: 'Physics' | 'Chemistry' | 'Mathematics' | 'Commerce & Econ' | 'Grammar';
  title: string;
  formula: string;
  note: string;
}

const FORMULA_SHEET: FormulaItem[] = [
  // Physics
  { subject: 'Physics', title: 'Equations of Motion', formula: 'v = u + at · s = ut + ½at² · v² = u² + 2as', note: 'Constant acceleration a' },
  { subject: 'Physics', title: 'Newton’s Second Law', formula: 'F = ma · p = mv · J = Δp', note: 'Force, momentum & impulse' },
  { subject: 'Physics', title: 'Work, Energy & Power', formula: 'W = Fs cosθ · KE = ½mv² · PE = mgh · P = W/t', note: 'SI units: Joule (J), Watt (W)' },
  { subject: 'Physics', title: 'Ohm’s Law & Electric Power', formula: 'V = IR · P = VI = I²R = V²/R', note: 'Series: R=ΣRᵢ · Parallel: 1/R=Σ1/Rᵢ' },
  { subject: 'Physics', title: 'Mirror & Lens Formula', formula: '1/f = 1/v − 1/u (lens) · 1/f = 1/v + 1/u (mirror)', note: 'Magnification m = v/u (lens), −v/u (mirror)' },
  { subject: 'Physics', title: 'Universal Constants', formula: 'g = 9.81 m/s² · c = 2.998×10⁸ m/s · G = 6.674×10⁻¹¹ N·m²/kg²', note: 'h = 6.626×10⁻³⁴ J·s · e = 1.602×10⁻¹⁹ C' },
  // Chemistry
  { subject: 'Chemistry', title: 'Mole Concept', formula: 'n = m / M = N / N_A = V(STP, 1 atm) / 22.4 L', note: 'Avogadro N_A = 6.022 × 10²³ mol⁻¹ (22.7 L at IUPAC 1 bar)' },
  { subject: 'Chemistry', title: 'Ideal Gas Equation', formula: 'PV = nRT', note: 'R = 8.314 J/(mol·K) = 0.0821 L·atm/(mol·K)' },
  { subject: 'Chemistry', title: 'pH & Neutrality', formula: 'pH = −log₁₀[H⁺] · pOH = −log₁₀[OH⁻] · pH + pOH = 14', note: 'At 25 °C (298 K)' },
  { subject: 'Chemistry', title: 'Molarity & Dilution', formula: 'M = n / V(L) · M₁V₁ = M₂V₂', note: 'Concentration in mol/L' },
  { subject: 'Chemistry', title: 'First Law / Enthalpy', formula: 'ΔU = q + w · ΔG = ΔH − TΔS', note: 'Spontaneous when ΔG < 0' },
  { subject: 'Chemistry', title: 'Common Ion Valencies', formula: 'SO₄²⁻, CO₃²⁻, PO₄³⁻, NO₃⁻, OH⁻, NH₄⁺', note: 'Key radicals for formula writing' },
  // Mathematics
  { subject: 'Mathematics', title: 'Quadratic Formula', formula: 'x = (−b ± √(b² − 4ac)) / 2a', note: 'Discriminant D = b² − 4ac' },
  { subject: 'Mathematics', title: 'Algebraic Identities', formula: '(a±b)² = a² ± 2ab + b² · a²−b² = (a−b)(a+b)', note: 'a³±b³ = (a±b)(a² ∓ ab + b²)' },
  { subject: 'Mathematics', title: 'Trigonometric Identities', formula: 'sin²θ + cos²θ = 1 · 1 + tan²θ = sec²θ', note: 'sin 2θ = 2 sinθ cosθ · cos 2θ = cos²θ − sin²θ' },
  { subject: 'Mathematics', title: 'Arithmetic & Geometric Series', formula: 'AP: Sₙ = n/2(2a + (n−1)d) · GP: Sₙ = a(rⁿ−1)/(r−1) (r ≠ 1)', note: 'Infinite GP (|r|<1): a/(1−r)' },
  { subject: 'Mathematics', title: 'Standard Derivatives', formula: 'd/dx(xⁿ)=nxⁿ⁻¹ · d/dx(eˣ)=eˣ · d/dx(sin x)=cos x', note: 'Product: (uv)′ = u′v + uv′' },
  { subject: 'Mathematics', title: 'Coordinate Geometry', formula: 'd = √((x₂−x₁)²+(y₂−y₁)²) · m = (y₂−y₁)/(x₂−x₁)', note: 'Line: y − y₁ = m(x − x₁)' },
  // Commerce & Econ
  { subject: 'Commerce & Econ', title: 'Accounting Equation', formula: 'Assets = Liabilities + Owner’s Equity', note: 'Fundamental balance-sheet identity' },
  { subject: 'Commerce & Econ', title: 'Liquidity Ratios', formula: 'Current Ratio = CA / CL · Quick Ratio = (CA − Inv) / CL', note: 'Ideal: 2:1 (Current), 1:1 (Quick)' },
  { subject: 'Commerce & Econ', title: 'Profitability Ratios', formula: 'GP% = (GP / Sales)×100 · NP% = (NP / Sales)×100', note: 'ROE = Net Income / Equity' },
  { subject: 'Commerce & Econ', title: 'Simple & Compound Interest', formula: 'SI = PRT/100 · A = P(1 + R/(100n))^(nt)', note: 'CI = A − P (R = annual rate in %)' },
  { subject: 'Commerce & Econ', title: 'Break-Even Point', formula: 'BEP (units) = Fixed Cost / (Selling Price − VC per unit)', note: 'Contribution = SP − VC' },
  { subject: 'Commerce & Econ', title: 'Elasticity of Demand', formula: 'Ed = (%ΔQ_d) / (%ΔP)', note: '|Ed| > 1 elastic · |Ed| < 1 inelastic' },
  // Grammar
  { subject: 'Grammar', title: 'Active → Passive Voice', formula: 'Object + be (tense) + V₃ (past participle) + by + Subject', note: 'e.g. She writes a letter → A letter is written by her' },
  { subject: 'Grammar', title: 'Tense Quick Matrix', formula: 'Simple: V₁/V₂/will+V₁ · Cont: be+V-ing · Perf: have/has/had+V₃', note: 'Perf. Cont.: have/has/had + been + V-ing' },
  { subject: 'Grammar', title: 'Conditional Clauses', formula: 'Zero: If+V₁, V₁ · 1st: If+V₁, will+V₁ · 2nd: If+V₂, would+V₁', note: '3rd: If+had+V₃, would have+V₃' },
];

const FORMULA_SUBJECTS = ['All', 'Saved', 'Physics', 'Chemistry', 'Mathematics', 'Commerce & Econ', 'Grammar'] as const;
const FORMULA_BOOKMARKS_KEY = 'lumen_formula_bookmarks_v1';
const QUICK_SYMBOLS = ['Δ', 'θ', '√', '²', '−', 'Σ', 'π'] as const;

const SYMBOL_ALIASES: Record<string, string> = {
  delta: 'Δ',
  theta: 'θ',
  sqrt: '√',
  pi: 'π',
  sigma: 'Σ',
  omega: 'Ω',
  alpha: 'α',
  beta: 'β',
  '^2': '²',
  '^3': '³',
  '-': '−',
};

function expandFormulaQueryTokens(rawQuery: string): string[] {
  const lower = rawQuery.trim().toLowerCase();
  if (!lower) return [];
  const tokens = new Set<string>([lower]);
  const mapped = SYMBOL_ALIASES[lower];
  if (mapped) tokens.add(mapped.toLowerCase());
  Object.entries(SYMBOL_ALIASES).forEach(([alias, sym]) => {
    if (lower.includes(alias)) {
      tokens.add(lower.replaceAll(alias, sym).toLowerCase());
    }
  });
  return Array.from(tokens);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const tokens = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    return expandFormulaQueryTokens(trimmed)
      .filter((t) => t.length > 0)
      .sort((a, b) => b.length - a.length);
  }, [query]);

  if (tokens.length === 0) return <>{text}</>;

  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);

  return (
    <>
      {parts.map((part, idx) =>
        tokens.some((tok) => tok === part.toLowerCase()) ? (
          <mark
            key={idx}
            className="rounded-sm bg-[#f5df98]/85 px-0.5 text-[#202b43] dark:bg-[#f0c96e]/30 dark:text-[#fef3c7]"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

function getFormulaId(item: FormulaItem): string {
  return `${item.subject}::${item.title}`;
}

function loadFormulaBookmarks(): string[] {
  try {
    const raw = window.localStorage.getItem(FORMULA_BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)));
  } catch {
    return [];
  }
}

interface ReferenceLabProps {
  cloudSynced?: boolean;
  cloudBookmarksJson?: string | null;
  onCloudBookmarksSave?: (json: string) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

export function ReferenceLab({
  cloudSynced = false,
  cloudBookmarksJson = null,
  onCloudBookmarksSave,
  onNotify,
}: ReferenceLabProps) {
  const [subTab, setSubTab] = useState<'periodic' | 'formulas'>('periodic');
  const [selectedEl, setSelectedEl] = useState<PeriodicElement>(ELEMENTS[5]); // Carbon default
  const [elSearch, setElSearch] = useState('');
  const [elCategory, setElCategory] = useState<'all' | ElementCategory>('all');

  const [formulaSearch, setFormulaSearch] = useState('');
  const [formulaSubject, setFormulaSubject] = useState<(typeof FORMULA_SUBJECTS)[number]>('All');
  const [copiedTitle, setCopiedTitle] = useState<string | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => loadFormulaBookmarks());
  const hydratedBookmarksRef = useRef<string | null>(null);
  const formulaSearchRef = useRef<HTMLInputElement | null>(null);

  // Quick keyboard shortcut: "/" or Cmd/Ctrl+K focuses formula search bar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        formulaSearchRef.current?.focus();
      } else if (!isTyping && e.key === '/') {
        e.preventDefault();
        formulaSearchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const bookmarkedSet = useMemo(() => new Set(bookmarkedIds), [bookmarkedIds]);

  // Merge cloud formula bookmarks once per snapshot (union so nothing is lost across devices)
  useEffect(() => {
    if (!cloudSynced || cloudBookmarksJson === null || cloudBookmarksJson === hydratedBookmarksRef.current) {
      return;
    }
    hydratedBookmarksRef.current = cloudBookmarksJson;
    try {
      const parsed = JSON.parse(cloudBookmarksJson) as unknown;
      if (!Array.isArray(parsed)) return;
      const incoming = parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
      setBookmarkedIds((prev) => {
        const merged = Array.from(new Set([...prev, ...incoming]));
        if (merged.length === prev.length && merged.every((id, i) => id === prev[i])) {
          return prev;
        }
        try {
          window.localStorage.setItem(FORMULA_BOOKMARKS_KEY, JSON.stringify(merged));
        } catch {
          // ignore storage quota
        }
        return merged;
      });
    } catch {
      // Ignore malformed cloud bookmarks payload
    }
  }, [cloudSynced, cloudBookmarksJson]);

  const toggleBookmark = (item: FormulaItem) => {
    const id = getFormulaId(item);
    const exists = bookmarkedSet.has(id);
    const next = exists ? bookmarkedIds.filter((entry) => entry !== id) : [...bookmarkedIds, id];
    setBookmarkedIds(next);
    const serialized = JSON.stringify(next);
    try {
      window.localStorage.setItem(FORMULA_BOOKMARKS_KEY, serialized);
    } catch {
      // ignore storage quota
    }
    if (cloudSynced && onCloudBookmarksSave && serialized.length <= 9800) {
      hydratedBookmarksRef.current = serialized;
      onCloudBookmarksSave(serialized);
    }
    onNotify?.('ok', exists ? `Removed "${item.title}" from saved formulas.` : `Bookmarked "${item.title}".`);
  };

  const elementMatches = useMemo(() => {
    const q = elSearch.trim().toLowerCase();
    return new Set(
      ELEMENTS.filter((el) => {
        if (elCategory !== 'all' && el.cat !== elCategory) return false;
        if (!q) return true;
        return (
          el.name.toLowerCase().includes(q) ||
          el.sym.toLowerCase().includes(q) ||
          String(el.z) === q
        );
      }).map((el) => el.z)
    );
  }, [elSearch, elCategory]);

  const filteredFormulas = useMemo(() => {
    const tokens = expandFormulaQueryTokens(formulaSearch);
    return FORMULA_SHEET.filter((item) => {
      if (formulaSubject === 'Saved' && !bookmarkedSet.has(getFormulaId(item))) return false;
      if (formulaSubject !== 'All' && formulaSubject !== 'Saved' && item.subject !== formulaSubject) return false;
      if (tokens.length === 0) return true;
      const haystack = `${item.title} ${item.formula} ${item.note} ${item.subject}`.toLowerCase();
      return tokens.some((tok) => haystack.includes(tok));
    });
  }, [formulaSearch, formulaSubject, bookmarkedSet]);

  const handleFormulaSearchChange = (value: string) => {
    setFormulaSearch(value);
    if (value.trim().length > 0 && subTab !== 'formulas') {
      setSubTab('formulas');
    }
  };

  const handleAppendSymbol = (symbol: string) => {
    const next = `${formulaSearch}${symbol}`;
    setFormulaSearch(next);
    if (subTab !== 'formulas') {
      setSubTab('formulas');
    }
    formulaSearchRef.current?.focus();
  };

  const handleCopyFormula = async (item: FormulaItem) => {
    try {
      await navigator.clipboard.writeText(`${item.title}: ${item.formula}`);
      setCopiedTitle(item.title);
      onNotify?.('ok', `Copied "${item.title}".`);
      window.setTimeout(() => setCopiedTitle((prev) => (prev === item.title ? null : prev)), 1800);
    } catch {
      onNotify?.('error', 'Could not copy formula.');
    }
  };

  return (
    <div className="stagger-rise space-y-5">
      {/* Sub-tab switch & Fast Formula Search Bar */}
      <div className="space-y-3 rounded-2xl border border-rule bg-sheet p-4 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] uppercase tracking-wide">
              Offline Reference Desk
            </p>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Interactive Periodic Table &amp; Formula Cheat Sheet
            </h2>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-rule bg-paper p-1">
            <button
              type="button"
              onClick={() => setSubTab('periodic')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                subTab === 'periodic' ? 'bg-[#641c32] text-[#f5ebd7]' : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
              }`}
            >
              <Atom className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Periodic Table (118)</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('formulas')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                subTab === 'formulas' ? 'bg-[#641c32] text-[#f5ebd7]' : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
              }`}
            >
              <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Formula Sheet{bookmarkedIds.length > 0 ? ` (${bookmarkedIds.length})` : ''}</span>
            </button>
          </div>
        </div>

        {/* Always-accessible fast text-filter bar for formulas by keyword or symbol */}
        <div className="flex flex-col gap-2.5 border-t border-rule/75 pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-lg">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#641c32]/75 dark:text-[#f4a4b8]/75"
              aria-hidden="true"
            />
            <input
              ref={formulaSearchRef}
              type="text"
              value={formulaSearch}
              onChange={(e) => handleFormulaSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && formulaSearch) {
                  setFormulaSearch('');
                }
              }}
              aria-label="Fast formula search by keyword or symbol"
              placeholder="Instant formula search: keyword or symbol (e.g. Ohm, pH, ΔG, θ, √, sin, BEP)..."
              className="h-10 w-full rounded-xl border border-[#d4af61]/55 bg-paper pl-10 pr-24 text-xs font-medium text-ink placeholder:text-ink-muted/80 focus:border-[#641c32] focus:bg-sheet focus:outline-none focus:ring-2 focus:ring-[#641c32]/15 transition-all"
            />
            <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
              {formulaSearch ? (
                <button
                  type="button"
                  onClick={() => {
                    setFormulaSearch('');
                    formulaSearchRef.current?.focus();
                  }}
                  aria-label="Clear formula search"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#f5ebd7] dark:bg-[#231f17] text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#e8d9bc] dark:hover:bg-[#352c1e] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center rounded-md border border-rule bg-sheet px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                  /
                </kbd>
              )}
              <span className="rounded-md bg-[#faf2e3] dark:bg-[#1e1b15] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#641c32] dark:text-[#f4a4b8] tabular-nums">
                {filteredFormulas.length}/{FORMULA_SHEET.length}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-ink-muted mr-0.5">Symbols:</span>
            {QUICK_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => handleAppendSymbol(sym)}
                title={`Filter formulas containing ${sym}`}
                aria-label={`Insert symbol ${sym} into formula search`}
                className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg border border-rule bg-paper px-2 font-mono text-xs font-bold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/60 dark:hover:border-[#e68ea6]/60 hover:bg-[#faf2e3] dark:hover:bg-[#262118] hover:text-[#641c32] dark:hover:text-[#f4a4b8] transition-colors cursor-pointer"
              >
                {sym}
              </button>
            ))}
          </div>
        </div>
      </div>

      {subTab === 'periodic' ? (
        <div className="space-y-4 rounded-2xl border border-rule bg-sheet p-4 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
          {/* Search & Category filters */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative max-w-xs flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={elSearch}
                onChange={(e) => setElSearch(e.target.value)}
                placeholder="Search name, symbol, or atomic #..."
                className="h-9 w-full rounded-xl border border-rule bg-paper pl-9 pr-3 text-xs text-ink focus:border-[#641c32] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setElCategory('all')}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  elCategory === 'all'
                    ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                    : 'border-rule bg-paper text-ink-muted hover:text-ink'
                }`}
              >
                All
              </button>
              {(Object.keys(CATEGORY_META) as ElementCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setElCategory((prev) => (prev === cat ? 'all' : cat))}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                    elCategory === cat ? `${CATEGORY_META[cat].chip} ring-2 ring-[#641c32]/40` : CATEGORY_META[cat].chip
                  }`}
                >
                  {CATEGORY_META[cat].label}
                </button>
              ))}
            </div>
          </div>

          {/* Selected Element Inspector */}
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#d4af61]/55 bg-[#faf2e3]/75 dark:bg-[#1e1b15]/75 p-4 sm:grid-cols-6 sm:items-center">
            <div className={`col-span-2 flex items-center gap-3 sm:col-span-2`}>
              <div className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-display shadow-xs ${CATEGORY_META[selectedEl.cat].cell}`}>
                <span className="font-mono text-[10px] font-bold leading-none">{selectedEl.z}</span>
                <span className="text-xl font-bold leading-tight">{selectedEl.sym}</span>
                <span className="font-mono text-[9px] leading-none">{selectedEl.mass}</span>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                  {CATEGORY_META[selectedEl.cat].label}
                </p>
                <h3 className="font-display truncate text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
                  {selectedEl.name}
                </h3>
                <p className="text-[11px] text-ink-muted">State at STP: <strong>{selectedEl.state}</strong></p>
              </div>
            </div>
            <div className="rounded-xl border border-rule bg-sheet px-3 py-2">
              <p className="text-[10px] font-semibold text-ink-muted uppercase">Atomic Mass</p>
              <p className="font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">{selectedEl.mass} u</p>
            </div>
            <div className="rounded-xl border border-rule bg-sheet px-3 py-2">
              <p className="text-[10px] font-semibold text-ink-muted uppercase">Valency / Ox.</p>
              <p className="font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">{selectedEl.valency}</p>
            </div>
            <div className="col-span-2 rounded-xl border border-rule bg-sheet px-3 py-2 sm:col-span-2">
              <p className="text-[10px] font-semibold text-ink-muted uppercase">Electron Shells (K, L, M...)</p>
              <p className="font-mono text-sm font-bold text-[#202b43] dark:text-[#f3f0e8] tabular-nums">{selectedEl.shells}</p>
            </div>
          </div>

          {/* 18-Column Scrollable Periodic Grid */}
          <div className="overflow-x-auto pb-2">
            <div
              className="grid min-w-[780px] gap-1"
              style={{
                gridTemplateColumns: 'repeat(18, minmax(40px, 1fr))',
                gridTemplateRows: 'repeat(7, minmax(48px, auto)) 14px repeat(2, minmax(48px, auto))',
              }}
            >
              {/* Lanthanide / Actinide placeholder markers */}
              <div
                style={{ gridRow: 6, gridColumn: 3 }}
                className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#f472b6] bg-[#fdf2f8] dark:bg-[#3a162b] text-[9px] font-bold text-[#831843] dark:text-[#fbcfe8]"
              >
                <span>57–71</span>
                <span>La–Lu</span>
              </div>
              <div
                style={{ gridRow: 7, gridColumn: 3 }}
                className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#d4af61] bg-[#faf2e3] dark:bg-[#1e1b15] text-[9px] font-bold text-[#641c32] dark:text-[#f4a4b8]"
              >
                <span>89–103</span>
                <span>Ac–Lr</span>
              </div>

              {ELEMENTS.map((el) => {
                const matched = elementMatches.has(el.z);
                const selected = selectedEl.z === el.z;
                return (
                  <button
                    key={el.z}
                    type="button"
                    onClick={() => setSelectedEl(el)}
                    style={{ gridRow: el.row, gridColumn: el.col }}
                    title={`${el.z} ${el.name} (${el.mass})`}
                    className={`flex flex-col items-center justify-center rounded-lg border px-0.5 py-1 text-center transition-all cursor-pointer ${
                      CATEGORY_META[el.cat].cell
                    } ${selected ? 'ring-2 ring-[#641c32] scale-105 z-10 shadow-md' : 'hover:brightness-95'} ${
                      matched ? 'opacity-100' : 'opacity-20'
                    }`}
                  >
                    <span className="font-mono text-[8.5px] font-semibold leading-none opacity-80">{el.z}</span>
                    <span className="font-display text-xs font-bold leading-tight">{el.sym}</span>
                    <span className="font-mono text-[7.5px] leading-none opacity-75">{el.mass}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-rule bg-sheet p-4 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {FORMULA_SUBJECTS.map((subj) => {
                const isSaved = subj === 'Saved';
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setFormulaSubject(subj)}
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-3 py-1 text-xs font-semibold cursor-pointer ${
                      formulaSubject === subj
                        ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                        : isSaved
                          ? 'border-[#d4af61]/70 bg-[#faf2e3] dark:bg-[#1e1b15] text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b]'
                          : 'border-rule bg-paper text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                    }`}
                  >
                    {isSaved && <Bookmark className="h-3 w-3" aria-hidden="true" />}
                    <span>{isSaved ? `Saved (${bookmarkedIds.length})` : subj}</span>
                  </button>
                );
              })}
              {cloudSynced && (
                <span className="inline-flex items-center gap-1 px-1.5 text-[11px] font-medium text-emerald-ok">
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Synced</span>
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-ink-muted tabular-nums">
              Showing <strong className="text-[#202b43] dark:text-[#f3f0e8]">{filteredFormulas.length}</strong>{' '}
              {filteredFormulas.length === 1 ? 'formula' : 'formulas'}
              {formulaSearch.trim() ? ` for “${formulaSearch.trim()}”` : ''}
            </p>
          </div>

          <div
            key={`${formulaSubject}::${formulaSearch.trim().toLowerCase()}`}
            className="formula-list-fade grid grid-cols-1 gap-3 md:grid-cols-2"
          >
            {filteredFormulas.map((item, idx) => {
              const copied = copiedTitle === item.title;
              const isBookmarked = bookmarkedSet.has(getFormulaId(item));
              return (
                <div
                  key={`${item.subject}-${item.title}`}
                  style={{ '--fc-fade-delay': `${Math.min(idx * 24, 180)}ms` } as React.CSSProperties}
                  className={`formula-card-fade flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                    isBookmarked
                      ? 'border-[#d4af61] bg-[#faf2e3]/45 dark:bg-[#1e1b15]/45'
                      : 'border-rule bg-paper/55'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold tracking-wide text-[#641c32] dark:text-[#f4a4b8] uppercase">
                          {item.subject}
                        </p>
                        <h3 className="font-display text-sm font-bold text-[#202b43] dark:text-[#f3f0e8]">
                          <HighlightedText text={item.title} query={formulaSearch} />
                        </h3>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleBookmark(item)}
                          aria-label={isBookmarked ? `Remove bookmark for ${item.title}` : `Bookmark ${item.title}`}
                          aria-pressed={isBookmarked}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                            isBookmarked
                              ? 'border-[#d4af61] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                              : 'border-rule bg-sheet text-ink-muted hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8]'
                          }`}
                        >
                          <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-[#d4af61]' : ''}`} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyFormula(item)}
                          aria-label={`Copy ${item.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
                        >
                          {copied ? <Check className="h-3.5 w-3.5 text-emerald-ok" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 rounded-lg border border-[#d4af61]/40 bg-sheet px-3 py-2 font-mono text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                      <HighlightedText text={item.formula} query={formulaSearch} />
                    </p>
                  </div>
                  <p className="mt-2 text-[11px] text-ink-muted">
                    <HighlightedText text={item.note} query={formulaSearch} />
                  </p>
                </div>
              );
            })}
          </div>
          {filteredFormulas.length === 0 && (
            <div className="formula-list-fade py-8 text-center">
              <p className="text-xs text-ink-muted">
                {formulaSubject === 'Saved'
                  ? 'No bookmarked formulas match. Tap the bookmark icon on any formula to save it here.'
                  : 'No formulas matched your search. Try another keyword, symbol, or switch to All subjects.'}
              </p>
              {formulaSearch.trim() && (
                <button
                  type="button"
                  onClick={() => setFormulaSearch('')}
                  className="mt-3 inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rule bg-paper px-3 py-1 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear Search</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
