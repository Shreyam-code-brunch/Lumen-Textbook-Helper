import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Atom,
  Award,
  BookOpen,
  CheckCircle2,
  Cloud,
  Compass,
  Cpu,
  Dna,
  Download,
  Eye,
  EyeOff,
  FlaskConical,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Maximize2,
  Move,
  Play,
  RotateCcw,
  Sigma,
  Sparkles,
  Timer,
  Trash2,
  TrendingUp,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { fetchWithBackoff, parseJsonSafe } from '../lib/speech';
import {
  AppView,
  GuardNotice,
  LANGUAGE_MAP,
  OutputLanguage,
  TextbookDiagramCategory,
  TextbookDiagramData,
  TextbookDiagramLabel,
  TextbookDiagramShape,
} from '../types/study';
import { GuardNoticeBanner } from './GuardNoticeBanner';

export type BuiltinDiagramId =
  | 'heart'
  | 'eye'
  | 'plant_cell'
  | 'animal_cell'
  | 'digestive_system'
  | 'nephron'
  | 'soil_layers'
  | 'water_cycle'
  | 'india_map'
  | 'earth_layers'
  | 'vernier_callipers'
  | 'ray_convex_lens'
  | 'ray_concave_mirror'
  | 'ray_snells_law'
  | 'ohms_law_circuit'
  | 'ac_generator'
  | 'distillation'
  | 'titration'
  | 'trig_unit_circle'
  | 'circular_flow'
  | 'govt_branches'
  | 'cpu_architecture'
  | 'freytag_plot';

interface BuiltinDiagramMeta {
  id: BuiltinDiagramId;
  category: Exclude<TextbookDiagramCategory, 'other'>;
  title: string;
  subtitle: string;
  labels: TextbookDiagramLabel[];
  legend?: { color: string; label: string }[];
  keyPoints: string[];
}

const BUILTIN_DIAGRAMS: BuiltinDiagramMeta[] = [
  {
    id: 'heart',
    category: 'biology',
    title: 'Human Heart (Internal Anatomy)',
    subtitle: 'Four-chambered double circulation organ showing chambers, valves, and major blood vessels.',
    legend: [
      { color: '#c84242', label: 'Oxygenated Blood' },
      { color: '#396aa3', label: 'Deoxygenated Blood' },
      { color: '#7a2c2c', label: 'Myocardium / Septum' },
    ],
    labels: [
      { id: 'svc', partId: 'svc', label: 'Superior Vena Cava', description: 'Carries deoxygenated blood from the upper body into the right atrium.', targetX: 332, targetY: 138, labelX: 162, labelY: 96, side: 'left' },
      { id: 'ra', partId: 'ra', label: 'Right Atrium', description: 'Upper right chamber that receives deoxygenated blood from the venae cavae.', targetX: 338, targetY: 222, labelX: 162, labelY: 185, side: 'left' },
      { id: 'tri', partId: 'tri', label: 'Tricuspid Valve', description: 'Three-flap valve preventing backflow from right ventricle to right atrium.', targetX: 356, targetY: 274, labelX: 162, labelY: 272, side: 'left' },
      { id: 'rv', partId: 'rv', label: 'Right Ventricle', description: 'Lower right chamber that pumps deoxygenated blood to the lungs via pulmonary artery.', targetX: 354, targetY: 350, labelX: 162, labelY: 356, side: 'left' },
      { id: 'ivc', partId: 'ivc', label: 'Inferior Vena Cava', description: 'Returns deoxygenated blood from the lower body into the right atrium.', targetX: 336, targetY: 422, labelX: 162, labelY: 432, side: 'left' },
      { id: 'aorta', partId: 'aorta', label: 'Aorta (Aortic Arch)', description: 'Largest artery; carries oxygenated blood from the left ventricle to the entire body.', targetX: 434, targetY: 102, labelX: 638, labelY: 96, side: 'right' },
      { id: 'pa', partId: 'pa', label: 'Pulmonary Artery', description: 'Carries deoxygenated blood from the right ventricle to the lungs for oxygenation.', targetX: 486, targetY: 170, labelX: 638, labelY: 166, side: 'right' },
      { id: 'pv', partId: 'pv', label: 'Pulmonary Veins', description: 'Bring oxygen-rich blood back from the lungs into the left atrium.', targetX: 500, targetY: 218, labelX: 638, labelY: 234, side: 'right' },
      { id: 'la', partId: 'la', label: 'Left Atrium', description: 'Upper left chamber receiving freshly oxygenated blood from the pulmonary veins.', targetX: 460, targetY: 224, labelX: 638, labelY: 298, side: 'right' },
      { id: 'lv', partId: 'lv', label: 'Left Ventricle', description: 'Thickest muscular chamber; pumps oxygenated blood through the aorta at high pressure.', targetX: 454, targetY: 344, labelX: 638, labelY: 368, side: 'right' },
      { id: 'septum', partId: 'septum', label: 'Septum', description: 'Muscular wall separating right and left halves so oxygenated and deoxygenated blood do not mix.', targetX: 404, targetY: 382, labelX: 638, labelY: 436, side: 'right' },
    ],
    keyPoints: [
      'The left ventricle has the thickest muscular wall because it pumps blood to the entire body.',
      'Pulmonary artery is the only artery carrying deoxygenated blood; pulmonary veins are the only veins carrying oxygenated blood.',
      'Double circulation keeps oxygen-rich and oxygen-poor blood completely separated by the septum.',
    ],
  },
  {
    id: 'eye',
    category: 'biology',
    title: 'Human Eye (Cross-Section)',
    subtitle: 'Optical anatomy showing refracting surfaces, iris control, retina, and optic nerve.',
    labels: [
      { id: 'cornea', partId: 'cornea', label: 'Cornea', description: 'Transparent curved front bulge providing most of the eye’s initial light refraction.', targetX: 256, targetY: 256, labelX: 162, labelY: 112, side: 'left' },
      { id: 'iris', partId: 'iris', label: 'Iris & Pupil', description: 'Iris controls pupil size to regulate how much light enters the eye.', targetX: 292, targetY: 214, labelX: 162, labelY: 204, side: 'left' },
      { id: 'lens', partId: 'lens', label: 'Crystalline Lens', description: 'Flexible convex lens that fine-tunes focal length (accommodation) onto the retina.', targetX: 322, targetY: 256, labelX: 162, labelY: 300, side: 'left' },
      { id: 'ciliary', partId: 'ciliary', label: 'Ciliary Muscles', description: 'Contract or relax to alter lens curvature for near and distant vision.', targetX: 322, targetY: 318, labelX: 162, labelY: 392, side: 'left' },
      { id: 'sclera', partId: 'sclera', label: 'Sclera', description: 'Tough protective white outer layer that maintains the spherical shape of the eye.', targetX: 438, targetY: 120, labelX: 638, labelY: 116, side: 'right' },
      { id: 'vitreous', partId: 'vitreous', label: 'Vitreous Humour', description: 'Clear gel filling the main cavity and supporting the retina against the back wall.', targetX: 430, targetY: 256, labelX: 638, labelY: 206, side: 'right' },
      { id: 'retina', partId: 'retina', label: 'Retina (Rods & Cones)', description: 'Light-sensitive inner layer where a real, inverted image is formed and converted to nerve impulses.', targetX: 526, targetY: 210, labelX: 638, labelY: 298, side: 'right' },
      { id: 'optic', partId: 'optic', label: 'Optic Nerve', description: 'Carries visual electrical signals from the retina to the brain’s visual cortex.', targetX: 548, targetY: 274, labelX: 638, labelY: 392, side: 'right' },
    ],
    keyPoints: [
      'A real, inverted image forms on the retina; the brain interprets it upright.',
      'Near point of distinct vision for a normal human eye is 25 cm; far point is infinity.',
      'The blind spot lacks rods and cones because the optic nerve exits the retina there.',
    ],
  },
  {
    id: 'soil_layers',
    category: 'geography',
    title: 'Soil Profile (Horizons O to R)',
    subtitle: 'Vertical cross-section showing distinct soil horizons from organic humus down to solid bedrock.',
    labels: [
      { id: 'o_h', partId: 'o_h', label: 'O Horizon (Humus)', description: 'Thin dark surface layer rich in fallen leaves and decomposed organic matter.', targetX: 390, targetY: 128, labelX: 162, labelY: 116, side: 'left' },
      { id: 'a_h', partId: 'a_h', label: 'A Horizon (Topsoil)', description: 'Dark, porous, fertile zone packed with roots, earthworms, minerals, and humus.', targetX: 360, targetY: 184, labelX: 162, labelY: 196, side: 'left' },
      { id: 'b_h', partId: 'b_h', label: 'B Horizon (Subsoil)', description: 'Lighter, compact layer rich in clay, iron oxides, and leached minerals with fewer roots.', targetX: 375, targetY: 266, labelX: 162, labelY: 280, side: 'left' },
      { id: 'c_h', partId: 'c_h', label: 'C Horizon (Regolith)', description: 'Partially weathered lumps and cracks of parent rock with almost no organic material.', targetX: 365, targetY: 348, labelX: 638, labelY: 340, side: 'right' },
      { id: 'r_h', partId: 'r_h', label: 'R Horizon (Bedrock)', description: 'Unweathered, solid continuous parent rock that resists digging and water percolation.', targetX: 430, targetY: 418, labelX: 638, labelY: 420, side: 'right' },
      { id: 'roots', partId: 'roots', label: 'Zone of Roots', description: 'Plant roots anchor in topsoil and absorb water and dissolved mineral nutrients.', targetX: 446, targetY: 198, labelX: 638, labelY: 190, side: 'right' },
    ],
    keyPoints: [
      'A Horizon (Topsoil) is the most fertile layer because it contains the highest amount of humus.',
      'Water percolating downward carries dissolved minerals from A Horizon into B Horizon (leaching).',
      'Parent rock in C and R horizons determines the soil’s mineral composition and texture.',
    ],
  },
  {
    id: 'india_map',
    category: 'geography',
    title: 'Map of India (Major Regions & Rivers)',
    subtitle: 'Outline map highlighting the Himalayas, Tropic of Cancer, major river basins, plateaus, and surrounding seas.',
    legend: [
      { color: '#1f6fb2', label: 'Major Rivers' },
      { color: '#b83227', label: 'Tropic of Cancer' },
      { color: '#855d38', label: 'Himalayas' },
      { color: '#d9a45f', label: 'Deccan / Thar' },
      { color: '#4e7535', label: 'Ghats' },
    ],
    labels: [
      { id: 'him', partId: 'him', label: 'The Himalayas', description: 'Young fold mountain arc along India’s northern border forming a climatic barrier.', targetX: 357, targetY: 134, labelX: 638, labelY: 108, side: 'right' },
      { id: 'thar', partId: 'thar', label: 'Thar Desert', description: 'Arid sandy desert region in western Rajasthan receiving very low annual rainfall.', targetX: 271, targetY: 195, labelX: 162, labelY: 166, side: 'left' },
      { id: 'ganga', partId: 'ganga', label: 'Ganga–Brahmaputra Basin', description: 'Fertile alluvial northern plain drained by the perennial Ganga, Yamuna, and Brahmaputra.', targetX: 396, targetY: 209, labelX: 638, labelY: 186, side: 'right' },
      { id: 'tropic', partId: 'tropic', label: 'Tropic of Cancer (23½°N)', description: 'Latitude dividing India almost evenly into tropical (south) and subtropical (north) zones.', targetX: 278, targetY: 236, labelX: 162, labelY: 244, side: 'left' },
      { id: 'deccan', partId: 'deccan', label: 'Deccan Plateau', description: 'Triangular volcanic plateau in peninsular India rich in black cotton soil and minerals.', targetX: 339, targetY: 312, labelX: 638, labelY: 286, side: 'right' },
      { id: 'ghats', partId: 'ghats', label: 'Western Ghats', description: 'Continuous mountain escarpment along the Arabian Sea causing heavy orographic monsoon rain.', targetX: 302, targetY: 346, labelX: 162, labelY: 336, side: 'left' },
      { id: 'bob', partId: 'bob', label: 'Andaman & Nicobar Islands', description: 'Eastern island archipelago curving through the Bay of Bengal.', targetX: 512, targetY: 378, labelX: 638, labelY: 382, side: 'right' },
      { id: 'laksh', partId: 'laksh', label: 'Lakshadweep Islands', description: 'Coral island group in the Arabian Sea off the Malabar coast of Kerala.', targetX: 285, targetY: 394, labelX: 162, labelY: 408, side: 'left' },
    ],
    keyPoints: [
      'The Tropic of Cancer (23°30′N) passes through 8 Indian states from Gujarat to Mizoram.',
      'India is flanked by the Arabian Sea (west), Bay of Bengal (east), and Indian Ocean (south).',
      'Peninsular rivers like Godavari and Krishna flow east into the Bay of Bengal; Narmada flows west.',
    ],
  },
  {
    id: 'earth_layers',
    category: 'geography',
    title: 'Internal Structure of the Earth',
    subtitle: 'Cutaway cross-section showing Crust, Mantle, Outer Core, and Inner Core with depth & state.',
    labels: [
      { id: 'crust', partId: 'crust', label: 'Crust (0–70 km)', description: 'Thin rocky outer shell divided into continental (SIAL) and oceanic (SIMA) crust.', targetX: 400, targetY: 82, labelX: 162, labelY: 118, side: 'left' },
      { id: 'mantle', partId: 'mantle', label: 'Mantle (up to 2,900 km)', description: 'Thick semi-solid silicate rock driving plate tectonics via slow convection currents.', targetX: 326, targetY: 214, labelX: 162, labelY: 230, side: 'left' },
      { id: 'outer_core', partId: 'outer_core', label: 'Outer Core (Liquid)', description: 'Molten iron and nickel layer whose churning generates Earth’s magnetic field.', targetX: 452, targetY: 286, labelX: 638, labelY: 256, side: 'right' },
      { id: 'inner_core', partId: 'inner_core', label: 'Inner Core (Solid)', description: 'Dense solid iron-nickel sphere at ~5,500 °C kept solid by immense pressure.', targetX: 400, targetY: 262, labelX: 638, labelY: 368, side: 'right' },
    ],
    keyPoints: [
      'Temperature and pressure both increase steeply with depth toward Earth’s center.',
      'Earth’s core is largely iron and nickel (often remembered as NIFE).',
      'Lithosphere consists of the crust plus the uppermost rigid part of the mantle.',
    ],
  },
  {
    id: 'vernier_callipers',
    category: 'physics',
    title: 'Vernier Callipers (Interactive Reading)',
    subtitle: 'Drag the slider to slide the movable jaw and practice calculating MSR + (VSD × LC).',
    labels: [
      { id: 'int_jaws', partId: 'int_jaws', label: 'Internal Jaws', description: 'Upper jaws used to measure the inner diameter of hollow cylinders or beakers.', targetX: 256, targetY: 158, labelX: 162, labelY: 108, side: 'left' },
      { id: 'ext_jaws', partId: 'ext_jaws', label: 'External Jaws', description: 'Lower jaws used to grip an object and measure outer diameter, length, or thickness.', targetX: 248, targetY: 332, labelX: 162, labelY: 366, side: 'left' },
      { id: 'main_scale', partId: 'main_scale', label: 'Main Scale (cm / mm)', description: 'Fixed graduated ruler marked in millimeters (1 MSD = 0.1 cm).', targetX: 440, targetY: 218, labelX: 638, labelY: 132, side: 'right' },
      { id: 'vernier_scale', partId: 'vernier_scale', label: 'Vernier Scale (10 div)', description: 'Sliding scale giving precision to 0.01 cm (Least Count = 1 MSD − 1 VSD).', targetX: 356, targetY: 264, labelX: 638, labelY: 282, side: 'right' },
      { id: 'depth_rod', partId: 'depth_rod', label: 'Depth Probe / Tail', description: 'Thin sliding strip on the right used to measure depth of narrow vessels or holes.', targetX: 590, targetY: 242, labelX: 638, labelY: 372, side: 'right' },
    ],
    keyPoints: [
      'Least Count (LC) = 1 Main Scale Division / Total Vernier Divisions = 1 mm / 10 = 0.1 mm (0.01 cm).',
      'Total Reading = Main Scale Reading (MSR) + (Vernier Scale Coincidence × LC).',
      'Always check zero error by closing the jaws completely before measuring an object.',
    ],
  },
  {
    id: 'distillation',
    category: 'chemistry',
    title: 'Simple Distillation Apparatus',
    subtitle: 'Laboratory setup to separate a volatile liquid from dissolved solids or liquids with different boiling points.',
    labels: [
      { id: 'thermo', partId: 'thermo', label: 'Thermometer', description: 'Measures the exact boiling point of the vapor passing into the condenser.', targetX: 318, targetY: 130, labelX: 162, labelY: 108, side: 'left' },
      { id: 'flask', partId: 'flask', label: 'Round-Bottom Flask', description: 'Holds the liquid mixture heated evenly over wire gauze to produce vapor.', targetX: 318, targetY: 274, labelX: 162, labelY: 244, side: 'left' },
      { id: 'burner', partId: 'burner', label: 'Bunsen Burner & Tripod', description: 'Provides controlled heat beneath the wire gauze to boil the mixture steadily.', targetX: 318, targetY: 376, labelX: 162, labelY: 382, side: 'left' },
      { id: 'condenser', partId: 'condenser', label: 'Liebig Condenser', description: 'Cooling jacket carrying cold water around the inner tube to condense vapor back to liquid.', targetX: 438, targetY: 212, labelX: 638, labelY: 152, side: 'right' },
      { id: 'water_flow', partId: 'water_flow', label: 'Water In (Bottom) / Out (Top)', description: 'Counter-current cold water enters at the bottom so the jacket stays completely filled.', targetX: 472, targetY: 256, labelX: 638, labelY: 266, side: 'right' },
      { id: 'distillate', partId: 'distillate', label: 'Distillate & Receiving Flask', description: 'Pure condensed liquid collected cleanly inside the conical flask.', targetX: 526, targetY: 370, labelX: 638, labelY: 382, side: 'right' },
    ],
    keyPoints: [
      'Cold water always enters from the lower inlet and exits from the upper outlet of the Liebig condenser.',
      'The thermometer bulb sits right at the side-arm level to record pure vapor temperature.',
      'Boiling chips prevent bumping (sudden violent boiling) inside the distillation flask.',
    ],
  },
  {
    id: 'titration',
    category: 'chemistry',
    title: 'Acid–Base Titration Setup',
    subtitle: 'Volumetric analysis apparatus used to find unknown concentration via an exact equivalence endpoint.',
    labels: [
      { id: 'burette', partId: 'burette', label: 'Graduated Burette', description: 'Long vertical tube delivering accurately measured volumes (to 0.05 mL) of titrant.', targetX: 416, targetY: 170, labelX: 638, labelY: 122, side: 'right' },
      { id: 'clamp', partId: 'clamp', label: 'Clamp & Retort Stand', description: 'Holds the burette strictly vertical to eliminate parallax reading errors.', targetX: 356, targetY: 204, labelX: 162, labelY: 186, side: 'left' },
      { id: 'stopcock', partId: 'stopcock', label: 'Stopcock Tap', description: 'Controls flow drop-by-drop when approaching the color-change endpoint.', targetX: 416, targetY: 274, labelX: 638, labelY: 258, side: 'right' },
      { id: 'conical', partId: 'conical', label: 'Conical Flask & Indicator', description: 'Holds measured analyte plus a few drops of indicator (e.g. phenolphthalein) for swirling.', targetX: 416, targetY: 376, labelX: 638, labelY: 368, side: 'right' },
      { id: 'tile', partId: 'tile', label: 'White Porcelain Tile', description: 'Bright background beneath the flask so the faintest endpoint color shift stands out.', targetX: 372, targetY: 424, labelX: 162, labelY: 412, side: 'left' },
    ],
    keyPoints: [
      'Always read the bottom of the meniscus at eye level for transparent aqueous solutions.',
      'Concordant titre readings should agree within ±0.1 mL before averaging.',
      'Use M₁V₁ = M₂V₂ (adjusted for mole ratio n₁, n₂) to calculate unknown molarity.',
    ],
  },
  {
    id: 'trig_unit_circle',
    category: 'mathematics',
    title: 'Trigonometric Unit Circle & ASTC',
    subtitle: 'Unit radius circle (r = 1) mapping sin θ, cos θ, special angles, and sign rules across all four quadrants.',
    labels: [
      { id: 'q1', partId: 'q1', label: 'Quadrant I (All +)', description: '0° to 90°: sin, cos, and tan are all positive (x > 0, y > 0).', targetX: 468, targetY: 192, labelX: 638, labelY: 146, side: 'right' },
      { id: 'q2', partId: 'q2', label: 'Quadrant II (Sin +)', description: '90° to 180°: only sine and cosecant are positive (x < 0, y > 0).', targetX: 332, targetY: 192, labelX: 162, labelY: 146, side: 'left' },
      { id: 'q3', partId: 'q3', label: 'Quadrant III (Tan +)', description: '180° to 270°: tangent and cotangent are positive (x < 0, y < 0).', targetX: 332, targetY: 328, labelX: 162, labelY: 358, side: 'left' },
      { id: 'q4', partId: 'q4', label: 'Quadrant IV (Cos +)', description: '270° to 360°: cosine and secant are positive (x > 0, y < 0).', targetX: 468, targetY: 328, labelX: 638, labelY: 358, side: 'right' },
      { id: 'pt', partId: 'pt', label: 'Point (cos θ, sin θ)', description: 'Horizontal projection equals cos θ; vertical height equals sin θ on a radius-1 circle.', targetX: 480, targetY: 164, labelX: 638, labelY: 252, side: 'right' },
      { id: 'radius', partId: 'radius', label: 'Hypotenuse r = 1', description: 'By Pythagoras, cos²θ + sin²θ = 1 holds for every angle θ.', targetX: 434, targetY: 214, labelX: 162, labelY: 252, side: 'left' },
    ],
    keyPoints: [
      'Remember ASTC ("All Students Take Calculus") for positive trig ratios in Quadrants I → IV.',
      'Exact identity: cos²θ + sin²θ = 1 comes directly from x² + y² = r² with r = 1.',
      'Full rotation = 360° = 2π radians; straight angle = 180° = π radians.',
    ],
  },
  {
    id: 'circular_flow',
    category: 'economics_commerce',
    title: 'Circular Flow of Income (2-Sector Model)',
    subtitle: 'Macroeconomic flow of goods, services, factors of production, and money payments between households and firms.',
    legend: [
      { color: '#2b76b9', label: 'Real Flow (Goods & Factors)' },
      { color: '#c48f3d', label: 'Money Flow (Payments & Income)' },
    ],
    labels: [
      { id: 'households', partId: 'households', label: 'Households Sector', description: 'Owners of land, labour, capital & enterprise; spend income buying goods and services.', targetX: 280, targetY: 260, labelX: 162, labelY: 170, side: 'left' },
      { id: 'firms', partId: 'firms', label: 'Firms / Producers', description: 'Hire factor inputs from households to produce goods and services for sale.', targetX: 520, targetY: 260, labelX: 638, labelY: 170, side: 'right' },
      { id: 'factor_flow', partId: 'factor_flow', label: 'Factor Services (Real)', description: 'Land, labour, capital, and entrepreneurship flow from households to firms.', targetX: 400, targetY: 158, labelX: 162, labelY: 96, side: 'left' },
      { id: 'factor_pay', partId: 'factor_pay', label: 'Factor Income (Money)', description: 'Rent, wages, interest, and profit paid by firms back to households.', targetX: 400, targetY: 204, labelX: 638, labelY: 96, side: 'right' },
      { id: 'goods_flow', partId: 'goods_flow', label: 'Goods & Services (Real)', description: 'Finished consumer products sold by firms to households.', targetX: 400, targetY: 362, labelX: 638, labelY: 382, side: 'right' },
      { id: 'spending', partId: 'spending', label: 'Consumption Spending', description: 'Money expenditure by households returning to firms as sales revenue.', targetX: 400, targetY: 316, labelX: 162, labelY: 382, side: 'left' },
    ],
    keyPoints: [
      'Real Flow traces physical goods and factor services; Money Flow moves in the opposite direction.',
      'In a simple 2-sector economy without savings, Total Production = Total Income = Total Expenditure.',
      'Savings, taxes, and imports act as leakages; investment, government spending, and exports are injections.',
    ],
  },
  {
    id: 'govt_branches',
    category: 'history_civics',
    title: 'Separation of Powers (3 Branches)',
    subtitle: 'Constitutional checks and balances dividing state authority across Legislature, Executive, and Judiciary.',
    labels: [
      { id: 'leg', partId: 'leg', label: 'Legislature (Parliament)', description: 'Makes and amends laws, approves budgets, and debates national policy.', targetX: 482, targetY: 142, labelX: 638, labelY: 120, side: 'right' },
      { id: 'exec', partId: 'exec', label: 'Executive (Government)', description: 'Implements and enforces laws through ministries, cabinet, and administration.', targetX: 218, targetY: 329, labelX: 162, labelY: 294, side: 'left' },
      { id: 'jud', partId: 'jud', label: 'Judiciary (Courts)', description: 'Interprets laws independently and protects citizens’ constitutional rights.', targetX: 582, targetY: 329, labelX: 638, labelY: 294, side: 'right' },
      { id: 'checks', partId: 'checks', label: 'Checks & Balances', description: 'Mutual oversight ensures no single branch becomes unchecked or authoritarian.', targetX: 364, targetY: 268, labelX: 162, labelY: 164, side: 'left' },
      { id: 'const', partId: 'const', label: 'Constitution', description: 'Supreme foundational law from which all three branches derive their powers.', targetX: 565, targetY: 422, labelX: 638, labelY: 416, side: 'right' },
    ],
    keyPoints: [
      'Legislature makes laws, Executive enforces them, and Judiciary interprets & reviews them.',
      'Judicial Review allows courts to strike down laws or orders that violate the Constitution.',
      'Proposed by Montesquieu to safeguard liberty and prevent concentration of power.',
    ],
  },
  {
    id: 'cpu_architecture',
    category: 'computer_science',
    title: 'Von Neumann Computer Architecture',
    subtitle: 'Block diagram linking Input, CPU (CU + ALU + Registers), Primary Memory, Storage, and Output.',
    labels: [
      { id: 'input', partId: 'input', label: 'Input Unit', description: 'Converts external data (keyboard, mouse, sensor) into binary form for processing.', targetX: 206, targetY: 242, labelX: 162, labelY: 242, side: 'left' },
      { id: 'cu', partId: 'cu', label: 'Control Unit (CU)', description: 'Directs fetch–decode–execute cycles and coordinates all buses and components.', targetX: 334, targetY: 180, labelX: 162, labelY: 120, side: 'left' },
      { id: 'alu', partId: 'alu', label: 'ALU (Arithmetic & Logic)', description: 'Performs addition, subtraction, comparisons, and Boolean logic operations.', targetX: 466, targetY: 253, labelX: 638, labelY: 120, side: 'right' },
      { id: 'memory', partId: 'memory', label: 'Primary Memory (RAM)', description: 'Temporarily stores active instructions and data for fast CPU access (volatile).', targetX: 318, targetY: 370, labelX: 162, labelY: 372, side: 'left' },
      { id: 'storage', partId: 'storage', label: 'Secondary Storage', description: 'Non-volatile permanent storage (SSD, HDD) for OS, files, and programs.', targetX: 592, targetY: 370, labelX: 638, labelY: 372, side: 'right' },
      { id: 'output', partId: 'output', label: 'Output Unit', description: 'Translates processed binary results back to human-readable text, audio, or visuals.', targetX: 594, targetY: 242, labelX: 638, labelY: 242, side: 'right' },
    ],
    keyPoints: [
      'Both instructions and data live together in main memory (stored-program concept).',
      'Registers inside the CPU are the fastest memory locations; RAM is next; SSD/HDD is slowest.',
      'Control, Data, and Address buses carry signals between CPU, Memory, and I/O devices.',
    ],
  },
  {
    id: 'freytag_plot',
    category: 'literature',
    title: 'Freytag’s Narrative Plot Pyramid',
    subtitle: 'Classic five-stage dramatic structure mapping tension across Exposition, Rising Action, Climax, Falling Action & Resolution.',
    labels: [
      { id: 'expo', partId: 'expo', label: '1. Exposition', description: 'Introduces setting, main characters, background mood, and the initial situation.', targetX: 252, targetY: 372, labelX: 162, labelY: 382, side: 'left' },
      { id: 'inciting', partId: 'inciting', label: 'Inciting Incident', description: 'Spark event that disrupts equilibrium and launches the central conflict.', targetX: 294, targetY: 332, labelX: 162, labelY: 280, side: 'left' },
      { id: 'rising', partId: 'rising', label: '2. Rising Action', description: 'Series of complications and obstacles that build suspense and stakes.', targetX: 342, targetY: 240, labelX: 162, labelY: 168, side: 'left' },
      { id: 'climax', partId: 'climax', label: '3. Climax (Peak)', description: 'Highest emotional turning point where the protagonist confronts the core conflict.', targetX: 400, targetY: 120, labelX: 638, labelY: 118, side: 'right' },
      { id: 'falling', partId: 'falling', label: '4. Falling Action', description: 'Consequences of the climax unfold and loose plot threads begin to resolve.', targetX: 468, targetY: 242, labelX: 638, labelY: 248, side: 'right' },
      { id: 'res', partId: 'res', label: '5. Resolution (Dénouement)', description: 'Final outcome restoring a new balance, revealing theme or moral closure.', targetX: 546, targetY: 372, labelX: 638, labelY: 382, side: 'right' },
    ],
    keyPoints: [
      'Tension peaks at the Climax, which decisively shifts the protagonist’s fortune.',
      'Conflict drives Rising Action — it can be internal (self) or external (character, society, nature).',
      'Dénouement literally means "untying the knot" of the plot’s central tensions.',
    ],
  },
  {
    id: 'plant_cell',
    category: 'biology',
    title: 'Plant Cell (Ultrastructure)',
    subtitle: 'Eukaryotic plant cell featuring rigid cellulose wall, large central vacuole, chloroplasts, and organelles.',
    labels: [
      { id: 'wall', partId: 'wall', label: 'Cell Wall', description: 'Rigid cellulose outer layer giving structural support and preventing osmotic bursting.', targetX: 252, targetY: 160, labelX: 162, labelY: 108, side: 'left' },
      { id: 'membrane', partId: 'membrane', label: 'Cell Membrane', description: 'Selectively permeable phospholipid bilayer regulating entry and exit of substances.', targetX: 266, targetY: 222, labelX: 162, labelY: 186, side: 'left' },
      { id: 'vacuole', partId: 'vacuole', label: 'Central Vacuole', description: 'Large fluid-filled sac maintaining turgor pressure and storing water, ions, and sugars.', targetX: 356, targetY: 298, labelX: 162, labelY: 274, side: 'left' },
      { id: 'cytoplasm', partId: 'cytoplasm', label: 'Cytoplasm', description: 'Gel-like cytosol where metabolic reactions take place and organelles stay suspended.', targetX: 300, targetY: 368, labelX: 162, labelY: 368, side: 'left' },
      { id: 'chloroplast', partId: 'chloroplast', label: 'Chloroplast', description: 'Green plastid containing chlorophyll where light energy drives photosynthesis.', targetX: 472, targetY: 146, labelX: 638, labelY: 108, side: 'right' },
      { id: 'nucleus', partId: 'nucleus', label: 'Nucleus & Nucleolus', description: 'Control centre containing chromatin (DNA) and producing ribosomes.', targetX: 468, targetY: 258, labelX: 638, labelY: 204, side: 'right' },
      { id: 'golgi', partId: 'golgi', label: 'Golgi Apparatus', description: 'Stacked membrane sacs that modify, sort, and package proteins for secretion.', targetX: 500, targetY: 332, labelX: 638, labelY: 298, side: 'right' },
      { id: 'mito', partId: 'mito', label: 'Mitochondrion', description: 'Powerhouse organelle producing ATP energy through aerobic respiration.', targetX: 432, targetY: 382, labelX: 638, labelY: 386, side: 'right' },
    ],
    keyPoints: [
      'Cell wall, chloroplasts, and a large central vacuole are key features absent in animal cells.',
      'Turgor pressure inside the central vacuole keeps non-woody plant stems upright.',
      'Chloroplasts convert CO₂ + H₂O into glucose using sunlight; mitochondria break glucose into ATP.',
    ],
  },
  {
    id: 'animal_cell',
    category: 'biology',
    title: 'Animal Cell (Ultrastructure)',
    subtitle: 'Cross-section of an animal cell showing flexible plasma membrane, nucleus, ER, Golgi, lysosomes & mitochondria.',
    labels: [
      { id: 'mem', partId: 'mem', label: 'Plasma Membrane', description: 'Flexible outer boundary controlling movement of nutrients and wastes.', targetX: 256, targetY: 210, labelX: 162, labelY: 112, side: 'left' },
      { id: 'er', partId: 'er', label: 'Rough ER & Ribosomes', description: 'Membrane network studded with ribosomes for protein synthesis and folding.', targetX: 336, targetY: 252, labelX: 162, labelY: 206, side: 'left' },
      { id: 'lyso', partId: 'lyso', label: 'Lysosome', description: 'Acidic vesicle packed with digestive enzymes to break down wastes and old organelles.', targetX: 314, targetY: 334, labelX: 162, labelY: 300, side: 'left' },
      { id: 'cyto', partId: 'cyto', label: 'Cytoplasm', description: 'Fluid interior supporting organelles and housing glycolysis.', targetX: 326, targetY: 388, labelX: 162, labelY: 390, side: 'left' },
      { id: 'nuc', partId: 'nuc', label: 'Nucleus', description: 'Double-membrane organelle safeguarding DNA and coordinating cell division.', targetX: 416, targetY: 222, labelX: 638, labelY: 112, side: 'right' },
      { id: 'cent', partId: 'cent', label: 'Centrioles', description: 'Paired microtubule cylinders that organize spindle fibres during mitosis.', targetX: 472, targetY: 184, labelX: 638, labelY: 204, side: 'right' },
      { id: 'golgi', partId: 'golgi', label: 'Golgi Apparatus', description: 'Processes and packs proteins and lipids into secretory vesicles.', targetX: 486, targetY: 288, labelX: 638, labelY: 298, side: 'right' },
      { id: 'mito', partId: 'mito', label: 'Mitochondrion', description: 'Site of cellular respiration generating ATP energy for cell activity.', targetX: 468, targetY: 358, labelX: 638, labelY: 390, side: 'right' },
    ],
    keyPoints: [
      'Animal cells lack a rigid cell wall and chloroplasts, allowing varied shapes and movement.',
      'Ribosomes synthesize proteins; Golgi bodies package and distribute them.',
      'Centrioles help form the mitotic spindle during cell division.',
    ],
  },
  {
    id: 'digestive_system',
    category: 'biology',
    title: 'Human Digestive System',
    subtitle: 'Alimentary canal and accessory digestive glands from oral cavity through intestines.',
    labels: [
      { id: 'mouth', partId: 'mouth', label: 'Mouth & Salivary Glands', description: 'Mechanical chewing and salivary amylase start breaking starch into maltose.', targetX: 392, targetY: 94, labelX: 162, labelY: 98, side: 'left' },
      { id: 'esoph', partId: 'esoph', label: 'Oesophagus (Food Pipe)', description: 'Muscular tube pushing swallowed bolus to the stomach via peristalsis.', targetX: 398, targetY: 158, labelX: 162, labelY: 172, side: 'left' },
      { id: 'liver', partId: 'liver', label: 'Liver & Gall Bladder', description: 'Produces bile salts stored in the gall bladder to emulsify dietary fats.', targetX: 354, targetY: 230, labelX: 162, labelY: 256, side: 'left' },
      { id: 'large', partId: 'large', label: 'Large Intestine (Colon)', description: 'Absorbs water and mineral salts, compacting undigested waste into faeces.', targetX: 332, targetY: 342, labelX: 162, labelY: 346, side: 'left' },
      { id: 'stomach', partId: 'stomach', label: 'Stomach', description: 'Churns food with HCl and pepsin enzyme to begin protein digestion.', targetX: 432, targetY: 238, labelX: 638, labelY: 152, side: 'right' },
      { id: 'pancreas', partId: 'pancreas', label: 'Pancreas', description: 'Secretes trypsin, lipase, and amylase into the duodenum to digest food.', targetX: 436, targetY: 278, labelX: 638, labelY: 238, side: 'right' },
      { id: 'small', partId: 'small', label: 'Small Intestine (Villi)', description: 'Primary site of complete digestion and nutrient absorption through finger-like villi.', targetX: 422, targetY: 344, labelX: 638, labelY: 326, side: 'right' },
      { id: 'rectum', partId: 'rectum', label: 'Rectum', description: 'Stores solidified waste briefly prior to egestion through the anus.', targetX: 400, targetY: 428, labelX: 638, labelY: 414, side: 'right' },
    ],
    keyPoints: [
      'Peristalsis is the wave-like muscular contraction propelling food down the entire canal.',
      'Bile emulsifies fats physically (no enzymes); pancreatic lipase digests them chemically.',
      'Villi massively increase surface area inside the small intestine for fast absorption.',
    ],
  },
  {
    id: 'nephron',
    category: 'biology',
    title: 'Human Nephron (Kidney Unit)',
    subtitle: 'Structural and functional filtration unit of the kidney showing ultrafiltration, reabsorption & secretion.',
    labels: [
      { id: 'art', partId: 'art', label: 'Renal Arteriole', description: 'Brings oxygenated blood rich in urea and wastes directly into the glomerulus.', targetX: 254, targetY: 114, labelX: 162, labelY: 96, side: 'left' },
      { id: 'bowman', partId: 'bowman', label: 'Bowman’s Capsule', description: 'Cup-shaped sac receiving filtered fluid (glomerular filtrate) from the blood.', targetX: 263, targetY: 158, labelX: 162, labelY: 160, side: 'left' },
      { id: 'glom', partId: 'glom', label: 'Glomerulus', description: 'High-pressure capillary tuft performing ultrafiltration of plasma.', targetX: 298, targetY: 166, labelX: 162, labelY: 228, side: 'left' },
      { id: 'pct', partId: 'pct', label: 'PCT (Proximal Tubule)', description: 'Reabsorbs 100% of glucose, amino acids, and most water & salts.', targetX: 368, targetY: 196, labelX: 162, labelY: 306, side: 'left' },
      { id: 'loop', partId: 'loop', label: 'Loop of Henle', description: 'Hairpin loop dipping into the medulla to concentrate urine and conserve water.', targetX: 392, targetY: 394, labelX: 162, labelY: 392, side: 'left' },
      { id: 'dct', partId: 'dct', label: 'DCT (Distal Tubule)', description: 'Fine-tunes Na⁺, K⁺, H⁺ ions and pH balance via selective secretion.', targetX: 468, targetY: 196, labelX: 638, labelY: 196, side: 'right' },
      { id: 'duct', partId: 'duct', label: 'Collecting Duct', description: 'Merges urine from multiple nephrons under ADH control to drain to renal pelvis.', targetX: 528, targetY: 318, labelX: 638, labelY: 332, side: 'right' },
    ],
    keyPoints: [
      'Each human kidney holds roughly 1 million nephrons working in parallel.',
      'Three urine steps: Ultrafiltration → Selective Reabsorption → Tubular Secretion.',
      'ADH hormone increases water reabsorption in the collecting duct when dehydrated.',
    ],
  },
  {
    id: 'water_cycle',
    category: 'geography',
    title: 'Hydrological Water Cycle',
    subtitle: 'Continuous solar-powered movement of water between oceans, atmosphere, land surface, and groundwater.',
    labels: [
      { id: 'sun', partId: 'sun', label: 'Solar Energy', description: 'Drives evaporation and transpiration by warming surface water and leaves.', targetX: 256, targetY: 112, labelX: 162, labelY: 108, side: 'left' },
      { id: 'cond', partId: 'cond', label: 'Condensation', description: 'Rising water vapour cools at altitude and turns into liquid cloud droplets.', targetX: 398, targetY: 138, labelX: 162, labelY: 204, side: 'left' },
      { id: 'evap', partId: 'evap', label: 'Evaporation', description: 'Liquid water from seas, lakes, and rivers changes into invisible vapour.', targetX: 298, targetY: 320, labelX: 162, labelY: 304, side: 'left' },
      { id: 'precip', partId: 'precip', label: 'Precipitation', description: 'Heavy cloud droplets fall as rain, snow, sleet, or hail over land and sea.', targetX: 520, targetY: 196, labelX: 638, labelY: 126, side: 'right' },
      { id: 'transp', partId: 'transp', label: 'Transpiration', description: 'Plants release water vapour through leaf stomata into the atmosphere.', targetX: 466, targetY: 280, labelX: 638, labelY: 224, side: 'right' },
      { id: 'runoff', partId: 'runoff', label: 'Surface Runoff', description: 'Rainwater flows downhill via streams and rivers back into the ocean.', targetX: 444, targetY: 326, labelX: 638, labelY: 318, side: 'right' },
      { id: 'ground', partId: 'ground', label: 'Infiltration & Groundwater', description: 'Water seeps through soil pores to recharge underground aquifers.', targetX: 486, targetY: 422, labelX: 638, labelY: 404, side: 'right' },
    ],
    keyPoints: [
      'Total water on Earth remains constant; it only changes physical state and location.',
      'Gravity drives precipitation, runoff, and underground infiltration back to sea level.',
      'Evapotranspiration combines evaporation from surfaces and transpiration from plants.',
    ],
  },
  {
    id: 'ray_convex_lens',
    category: 'physics',
    title: 'Convex Lens Ray Diagram (Object beyond 2F)',
    subtitle: 'Image formation using the two principal rays: parallel-through-focus and undeviated optical centre ray.',
    labels: [
      { id: 'obj', partId: 'obj', label: 'Object (AB, beyond 2F₁)', description: 'Upright object positioned beyond twice the focal length on the left.', targetX: 256, targetY: 216, labelX: 162, labelY: 132, side: 'left' },
      { id: 'axis', partId: 'axis', label: 'Principal Axis', description: 'Horizontal reference line passing cleanly through the optical centre O.', targetX: 222, targetY: 266, labelX: 162, labelY: 266, side: 'left' },
      { id: 'f1', partId: 'f1', label: 'Focus F₁ & 2F₁', description: 'Focal point on the object side; distance OF₁ equals focal length f.', targetX: 320, targetY: 266, labelX: 162, labelY: 382, side: 'left' },
      { id: 'lens', partId: 'lens', label: 'Convex (Converging) Lens', description: 'Thicker in the middle; bends parallel rays inward to meet at focus F₂.', targetX: 400, targetY: 164, labelX: 638, labelY: 112, side: 'right' },
      { id: 'ray1', partId: 'ray1', label: 'Refracted Ray (via F₂)', description: 'Incident ray parallel to principal axis refracts through focus F₂.', targetX: 460, targetY: 266, labelX: 638, labelY: 204, side: 'right' },
      { id: 'f2', partId: 'f2', label: 'Optical Centre (O)', description: 'Central point of lens through which light passes straight without bending.', targetX: 400, targetY: 266, labelX: 638, labelY: 300, side: 'right' },
      { id: 'img', partId: 'img', label: 'Image (A′B′, between F₂ & 2F₂)', description: 'Real, inverted, and diminished image formed where refracted rays meet.', targetX: 503, targetY: 298, labelX: 638, labelY: 392, side: 'right' },
    ],
    keyPoints: [
      'Lens formula: 1/f = 1/v − 1/u (with New Cartesian sign convention: u < 0, f > 0 for convex).',
      'Object beyond 2F₁ always yields a Real, Inverted, Diminished image between F₂ and 2F₂.',
      'Ray through optical centre O emerges completely undeviated.',
    ],
  },
  {
    id: 'ac_generator',
    category: 'physics',
    title: 'AC Generator (Dynamo)',
    subtitle: 'Converts mechanical rotation into alternating electric current using electromagnetic induction.',
    labels: [
      { id: 'npole', partId: 'npole', label: 'North Pole (N)', description: 'Strong permanent magnet pole producing uniform magnetic field lines left to right.', targetX: 264, targetY: 214, labelX: 162, labelY: 120, side: 'left' },
      { id: 'coil', partId: 'coil', label: 'Armature Coil (ABCD)', description: 'Rotating rectangular copper coil cutting magnetic flux to induce alternating EMF.', targetX: 398, targetY: 216, labelX: 162, labelY: 236, side: 'left' },
      { id: 'rings', partId: 'rings', label: 'Slip Rings (S₁ & S₂)', description: 'Full brass rings attached to coil ends that rotate continuously with the armature.', targetX: 374, targetY: 350, labelX: 162, labelY: 368, side: 'left' },
      { id: 'spole', partId: 'spole', label: 'South Pole (S)', description: 'Opposite magnet pole receiving the magnetic flux lines across the air gap.', targetX: 534, targetY: 214, labelX: 638, labelY: 120, side: 'right' },
      { id: 'brushes', partId: 'brushes', label: 'Carbon Brushes (B₁ & B₂)', description: 'Stationary graphite contacts pressing gently on slip rings to collect current.', targetX: 432, targetY: 360, labelX: 638, labelY: 248, side: 'right' },
      { id: 'load', partId: 'load', label: 'External Load / Galvanometer', description: 'Receives alternating current that reverses direction every half-rotation.', targetX: 486, targetY: 434, labelX: 638, labelY: 382, side: 'right' },
    ],
    keyPoints: [
      'Works on Faraday’s Law of Electromagnetic Induction and Fleming’s Right-Hand Rule.',
      'Slip rings (unlike split-ring commutators in DC) preserve alternating polarity every 180°.',
      'Induced EMF is maximum when the coil plane lies parallel to the magnetic field.',
    ],
  },
  {
    id: 'ray_concave_mirror',
    category: 'physics',
    title: 'Concave Mirror Ray Diagram (Interactive)',
    subtitle: 'Drag the object distance slider to see real inverted vs virtual magnified reflections using the mirror formula.',
    labels: [
      { id: 'obj_m', partId: 'obj_m', label: 'Object (AB)', description: 'Upright object placed in front of the reflecting concave surface.', targetX: 296, targetY: 222, labelX: 162, labelY: 128, side: 'left' },
      { id: 'axis_m', partId: 'axis_m', label: 'Principal Axis', description: 'Straight line passing through centre of curvature C, focus F, and pole P.', targetX: 230, targetY: 266, labelX: 162, labelY: 266, side: 'left' },
      { id: 'cf_m', partId: 'cf_m', label: 'Focus (F) & Centre (C)', description: 'Parallel rays reflect through F; radius of curvature R = 2f.', targetX: 380, targetY: 266, labelX: 162, labelY: 388, side: 'left' },
      { id: 'mirror', partId: 'mirror', label: 'Concave Mirror (M)', description: 'Spherical mirror curving inward; converges parallel light rays to focus F.', targetX: 460, targetY: 174, labelX: 638, labelY: 128, side: 'right' },
      { id: 'pole', partId: 'pole', label: 'Pole (P)', description: 'Geometric centre of the mirror surface; ray at P reflects with equal angle.', targetX: 460, targetY: 266, labelX: 638, labelY: 266, side: 'right' },
      { id: 'img_m', partId: 'img_m', label: 'Image (A′B′)', description: 'Real and inverted outside F; virtual, erect, and magnified inside F.', targetX: 356, targetY: 300, labelX: 638, labelY: 392, side: 'right' },
    ],
    keyPoints: [
      'Mirror formula: 1/f = 1/v + 1/u (New Cartesian: u < 0, f < 0 for concave mirror).',
      'Magnification m = −v/u; negative m means real & inverted, positive m means virtual & erect.',
      'Object inside focus F forms a magnified virtual image behind the mirror (shaving/dentist mirror).',
    ],
  },
  {
    id: 'ray_snells_law',
    category: 'physics',
    title: 'Snell’s Law & Total Internal Reflection',
    subtitle: 'Adjust the angle of incidence and switch optical media to watch bending toward/away from the normal and TIR.',
    labels: [
      { id: 'normal_s', partId: 'normal_s', label: 'Normal Line (N)', description: 'Perpendicular reference line drawn to the boundary at the point of incidence.', targetX: 400, targetY: 132, labelX: 162, labelY: 120, side: 'left' },
      { id: 'inc_s', partId: 'inc_s', label: 'Incident Ray (θ₁)', description: 'Incoming light ray travelling through medium 1 with refractive index n₁.', targetX: 325, targetY: 186, labelX: 162, labelY: 230, side: 'left' },
      { id: 'med1_s', partId: 'med1_s', label: 'Medium 1 (n₁)', description: 'Upper optical medium where the light ray originates.', targetX: 280, targetY: 150, labelX: 162, labelY: 350, side: 'left' },
      { id: 'bnd_s', partId: 'bnd_s', label: 'Boundary Interface', description: 'Surface separating the two transparent media of indices n₁ and n₂.', targetX: 520, targetY: 256, labelX: 638, labelY: 160, side: 'right' },
      { id: 'ref_s', partId: 'ref_s', label: 'Refracted / TIR Ray (θ₂)', description: 'Bends toward normal if n₂ > n₁; reflects completely inside if θ₁ > θc.', targetX: 455, targetY: 342, labelX: 638, labelY: 286, side: 'right' },
      { id: 'med2_s', partId: 'med2_s', label: 'Medium 2 (n₂)', description: 'Lower optical medium into which light attempts to refract.', targetX: 515, targetY: 382, labelX: 638, labelY: 400, side: 'right' },
    ],
    keyPoints: [
      'Snell’s Law: n₁ sin θ₁ = n₂ sin θ₂.',
      'Critical angle occurs when n₁ > n₂ and sin θc = n₂ / n₁ (θ₂ = 90°).',
      'For θ₁ > θc, all light reflects inside the denser medium (Total Internal Reflection).',
    ],
  },
  {
    id: 'ohms_law_circuit',
    category: 'physics',
    title: 'Ohm’s Law Simple Circuit (Interactive)',
    subtitle: 'Vary battery voltage V and load resistance R to observe live current I = V/R, power P = VI, and bulb brightness.',
    labels: [
      { id: 'battery', partId: 'battery', label: 'DC Battery (V)', description: 'Provides the potential difference driving electric current around the closed loop.', targetX: 274, targetY: 264, labelX: 162, labelY: 184, side: 'left' },
      { id: 'switch', partId: 'switch', label: 'Closed Key / Switch', description: 'Completes the conducting loop so charge flows continuously.', targetX: 346, targetY: 358, labelX: 162, labelY: 348, side: 'left' },
      { id: 'ammeter', partId: 'ammeter', label: 'Ammeter (A · Series)', description: 'Connected in series to measure total circuit current I in amperes.', targetX: 400, targetY: 168, labelX: 638, labelY: 132, side: 'right' },
      { id: 'resistor', partId: 'resistor', label: 'Load / Resistor (R)', description: 'Opposes current flow; dissipates electrical power as P = I²R.', targetX: 536, targetY: 254, labelX: 638, labelY: 256, side: 'right' },
      { id: 'voltmeter', partId: 'voltmeter', label: 'Voltmeter (V · Parallel)', description: 'Connected in parallel across the load to read potential drop V.', targetX: 460, targetY: 324, labelX: 638, labelY: 382, side: 'right' },
    ],
    keyPoints: [
      'Ohm’s Law: V = I × R (at constant temperature, current is proportional to voltage).',
      'Ammeters have very low resistance and sit in series; voltmeters have very high resistance and sit in parallel.',
      'Electrical power dissipated: P = V × I = I²R = V²/R.',
    ],
  },
];

const CATEGORY_TABS: { id: 'all' | Exclude<TextbookDiagramCategory, 'other'>; label: string; icon: typeof Dna }[] = [
  { id: 'all', label: 'All Subjects', icon: ImageIcon },
  { id: 'biology', label: 'Biology', icon: Dna },
  { id: 'geography', label: 'Geography', icon: Compass },
  { id: 'physics', label: 'Physics', icon: Atom },
  { id: 'chemistry', label: 'Chemistry', icon: FlaskConical },
  { id: 'mathematics', label: 'Maths', icon: Sigma },
  { id: 'economics_commerce', label: 'Econ & Commerce', icon: TrendingUp },
  { id: 'history_civics', label: 'History & Civics', icon: Landmark },
  { id: 'computer_science', label: 'Computer Sc.', icon: Cpu },
  { id: 'literature', label: 'Literature', icon: BookOpen },
];

const CUSTOM_EXAMPLES = [
  'Parts of a Flower',
  'OSI 7-Layer Network Model',
  'Accounting Cycle Flowchart',
  'Volcano Cross-Section',
  'Human Kidney & Nephron',
  'Electrolysis of Water',
];

function wrapLabelLines(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      const rest = words.slice(i).join(' ');
      if (rest.length > maxChars + 4) {
        lines.push(`${rest.slice(0, maxChars + 1).trimEnd()}…`);
      } else {
        lines.push(rest);
      }
      return lines;
    }
    current = candidate;
  }
  if (current) lines.push(current);
  return lines;
}

function CalloutLayer({
  labels,
  showLabels,
  activeLabelId,
  onSelect,
}: {
  labels: TextbookDiagramLabel[];
  showLabels: boolean;
  activeLabelId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <g>
      {labels.map((lbl, idx) => {
        const isActive = activeLabelId === lbl.id;
        const isLeft = lbl.side === 'left';
        const dotX = lbl.labelX;
        const maxW = isLeft ? Math.max(92, lbl.labelX - 10) : Math.max(92, 790 - lbl.labelX);
        const displayText = showLabels || isActive ? lbl.label : `#${idx + 1} (Tap)`;
        const maxCharsPerLine = Math.max(18, Math.floor((maxW - 18) / 5.75));
        const lines = wrapLabelLines(displayText, maxCharsPerLine);
        const isTwoLine = lines.length > 1;
        const longestLen = Math.max(...lines.map((l) => l.length));
        const desiredW = Math.max(82, longestLen * 5.95 + 20);
        const boxW = Math.min(maxW, desiredW);
        const boxH = isTwoLine ? 34 : 25;
        const boxX = isLeft ? lbl.labelX - boxW - 2 : lbl.labelX + 2;
        const elbowX = isLeft
          ? Math.max(lbl.labelX + 10, Math.min(lbl.targetX - 10, lbl.targetX - 18))
          : Math.min(lbl.labelX - 10, Math.max(lbl.targetX + 10, lbl.targetX + 18));
        return (
          <g
            key={lbl.id}
            onClick={() => onSelect(lbl.id)}
            style={{ cursor: 'pointer' }}
          >
            {/* Subtle halo under leader polyline for crisp contrast over map/art */}
            <polyline
              points={`${lbl.targetX},${lbl.targetY} ${elbowX},${lbl.labelY} ${dotX},${lbl.labelY}`}
              fill="none"
              stroke="#fffdf9"
              strokeWidth={isActive ? 4.2 : 3}
              strokeLinejoin="round"
              opacity={showLabels || isActive ? 0.72 : 0.35}
            />
            <polyline
              points={`${lbl.targetX},${lbl.targetY} ${elbowX},${lbl.labelY} ${dotX},${lbl.labelY}`}
              fill="none"
              stroke={isActive ? '#641c32' : '#475569'}
              strokeWidth={isActive ? 2 : 1.25}
              strokeDasharray={isActive ? undefined : '2.5 2'}
              strokeLinejoin="round"
              opacity={showLabels || isActive ? 1 : 0.5}
            />
            <circle
              cx={lbl.targetX}
              cy={lbl.targetY}
              r={isActive ? 5.6 : 3.8}
              fill={isActive ? '#d4af61' : '#641c32'}
              stroke="#fffdf9"
              strokeWidth={1.7}
            />
            <rect
              x={boxX}
              y={lbl.labelY - boxH / 2}
              width={boxW}
              height={boxH}
              rx={7}
              fill={isActive ? '#641c32' : '#fffdf9'}
              stroke={isActive ? '#641c32' : '#c8bda9'}
              strokeWidth={isActive ? 1.6 : 1.1}
              filter="url(#td-soft-shadow)"
            />
            <text
              x={isLeft ? boxX + boxW - 9 : boxX + 9}
              y={isTwoLine ? lbl.labelY - 3 : lbl.labelY + 3.5}
              textAnchor={isLeft ? 'end' : 'start'}
              fontSize={isTwoLine ? '9.3' : '10.1'}
              fontWeight={isActive ? '700' : '600'}
              fill={isActive ? '#f5ebd7' : '#202b43'}
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            >
              {isTwoLine ? (
                <>
                  <tspan x={isLeft ? boxX + boxW - 9 : boxX + 9} dy="0">
                    {lines[0]}
                  </tspan>
                  <tspan x={isLeft ? boxX + boxW - 9 : boxX + 9} dy="11.5">
                    {lines[1]}
                  </tspan>
                </>
              ) : (
                lines[0]
              )}
            </text>
            {(showLabels || isActive) && <title>{lbl.label}</title>}
          </g>
        );
      })}
    </g>
  );
}

function BuiltinDiagramArt({
  id,
  vernierReadingMm,
  lensObjectU = 144,
  mirrorObjectU = 160,
  snellTheta1 = 42,
  snellN1 = 1.0,
  snellN2 = 1.5,
  ohmVoltage = 12,
  ohmResistance = 6,
  highlightPart,
}: {
  id: BuiltinDiagramId;
  vernierReadingMm: number;
  lensObjectU?: number;
  mirrorObjectU?: number;
  snellTheta1?: number;
  snellN1?: number;
  snellN2?: number;
  ohmVoltage?: number;
  ohmResistance?: number;
  highlightPart?: string;
}) {
  const hi = (part: string) => (highlightPart === part ? 2.8 : undefined);
  const hiStroke = (part: string, fallback: string) => (highlightPart === part ? '#d4af61' : fallback);

  switch (id) {
    case 'heart':
      return (
        <g filter="url(#td-soft-shadow)">
          {/* Superior & Inferior Vena Cava */}
          <path id="svc" d="M316 96 L316 205 L350 205 L350 96 Z" fill="url(#td-blue-vessel)" stroke={hiStroke('svc', '#1e3a5f')} strokeWidth={hi('svc') || 2} />
          <path id="ivc" d="M318 355 L318 446 L350 446 L350 355 Z" fill="url(#td-blue-vessel)" stroke={hiStroke('ivc', '#1e3a5f')} strokeWidth={hi('ivc') || 2} />
          {/* Aorta arch & branches */}
          <path id="aorta" d="M398 188 C392 106 424 76 468 90 C486 96 494 120 492 162 L462 162 C462 132 454 120 440 120 C422 120 416 140 420 188 Z" fill="url(#td-red-vessel)" stroke={hiStroke('aorta', '#6e1e1e')} strokeWidth={hi('aorta') || 2} />
          <path d="M418 96 L414 68 M442 86 L444 62 M466 92 L474 70" stroke="#cf4545" strokeWidth="10" strokeLinecap="round" />
          <path d="M418 96 L414 68 M442 86 L444 62 M466 92 L474 70" stroke="#6e1e1e" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          {/* Pulmonary artery branching */}
          <path id="pa" d="M392 222 C398 164 434 152 496 154 L496 178 C452 178 426 184 420 226 Z" fill="url(#td-blue-vessel)" stroke={hiStroke('pa', '#1e3a5f')} strokeWidth={hi('pa') || 2} />
          {/* Pulmonary veins */}
          <path id="pv" d="M468 206 L516 202 M468 226 L516 228" stroke="#cf4545" strokeWidth="11" strokeLinecap="round" />
          <path d="M468 206 L516 202 M468 226 L516 228" stroke="#6e1e1e" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          {/* Outer muscular heart wall */}
          <path
            d="M342 184 C290 190 276 260 300 318 C324 378 376 422 418 428 C470 420 526 352 524 272 C522 200 478 176 436 182 C406 186 382 180 342 184 Z"
            fill="url(#td-heart-wall)"
            stroke="#4c1919"
            strokeWidth="2.8"
          />
          {/* Right Atrium */}
          <path id="ra" d="M312 198 C302 228 312 260 342 264 L384 252 C384 218 370 192 342 192 Z" fill="url(#td-blue-vessel)" stroke={hiStroke('ra', '#1c3554')} strokeWidth={hi('ra') || 1.8} />
          {/* Right Ventricle */}
          <path id="rv" d="M322 280 C316 330 352 384 398 398 L398 272 Z" fill="url(#td-blue-vessel)" stroke={hiStroke('rv', '#1c3554')} strokeWidth={hi('rv') || 1.8} />
          {/* Left Atrium */}
          <path id="la" d="M424 196 C462 194 494 210 492 252 L426 258 Z" fill="url(#td-red-vessel)" stroke={hiStroke('la', '#6e1e1e')} strokeWidth={hi('la') || 1.8} />
          {/* Left Ventricle (thicker muscular wall!) */}
          <path id="lv" d="M418 276 L490 274 C492 332 456 384 420 398 Z" fill="url(#td-red-vessel)" stroke={hiStroke('lv', '#6e1e1e')} strokeWidth={hi('lv') || 1.8} />
          {/* Septum */}
          <path id="septum" d="M398 258 L418 258 L420 404 L398 402 Z" fill="#6b2525" stroke={hiStroke('septum', '#4a1717')} strokeWidth={hi('septum') || 1.5} />
          {/* Tricuspid & Bicuspid Valve cusps */}
          <path id="tri" d="M332 268 Q356 286 384 266" fill="none" stroke={hiStroke('tri', '#f8efd6')} strokeWidth={hi('tri') ? 4.4 : 3.2} strokeLinecap="round" />
          <path d="M426 266 Q456 286 486 266" fill="none" stroke="#f8efd6" strokeWidth="3.2" strokeLinecap="round" />
          {/* Subtle specular anatomical sheen */}
          <ellipse cx="456" cy="316" rx="18" ry="38" fill="#ffffff" opacity="0.08" transform="rotate(14 456 316)" />
          <ellipse cx="352" cy="322" rx="14" ry="32" fill="#ffffff" opacity="0.09" transform="rotate(-14 352 322)" />
          {/* Blood flow directional arrows */}
          <path d="M333 118 L333 176" stroke="#dbeafe" strokeWidth="2.4" markerEnd="url(#td-arrow-light)" />
          <path d="M346 296 L368 352" stroke="#dbeafe" strokeWidth="2.2" markerEnd="url(#td-arrow-light)" />
          <path d="M452 296 L450 352" stroke="#fee2e2" strokeWidth="2.2" markerEnd="url(#td-arrow-light)" />
          <path d="M456 226 L440 250" stroke="#fee2e2" strokeWidth="2" markerEnd="url(#td-arrow-light)" />
        </g>
      );

    case 'eye':
      return (
        <g filter="url(#td-soft-shadow)">
          {/* Optic nerve stem */}
          <path id="optic" d="M518 232 L582 246 L582 294 L518 286 Z" fill="#e5c78f" stroke={hiStroke('optic', '#7a5c29')} strokeWidth={hi('optic') || 2} />
          <path d="M524 252 L578 262 M524 268 L578 278" stroke="#9e7834" strokeWidth="1.4" />
          {/* Sclera outer coat */}
          <circle id="sclera" cx="404" cy="256" r="134" fill="#faf7f2" stroke={hiStroke('sclera', '#334155')} strokeWidth={hi('sclera') || 3.8} />
          {/* Choroid + Retina inner layers */}
          <path id="retina" d="M300 184 A122 122 0 1 1 300 328" fill="none" stroke={hiStroke('retina', '#d97b24')} strokeWidth={hi('retina') ? 6 : 4.5} />
          <path d="M294 176 A129 129 0 1 1 294 336" fill="none" stroke="#9c2c2c" strokeWidth="2.6" />
          {/* Vitreous humour interior with radial gradient */}
          <path id="vitreous" d="M322 152 A118 118 0 1 1 322 360 Q338 256 322 152 Z" fill="url(#td-vitreous-grad)" opacity="0.88" stroke={hiStroke('vitreous', 'none')} strokeWidth={hi('vitreous') || 0} />
          {/* Cornea bulge */}
          <path id="cornea" d="M296 178 C240 208 240 304 296 334 C284 300 284 212 296 178 Z" fill="url(#td-cornea-grad)" stroke={hiStroke('cornea', '#2c6d91')} strokeWidth={hi('cornea') || 2.4} />
          {/* Ciliary muscles */}
          <path id="ciliary" d="M306 168 L332 198 L320 206 L296 180 Z M306 344 L332 314 L320 306 L296 332 Z" fill="#b45a66" stroke={hiStroke('ciliary', '#5e242c')} strokeWidth={hi('ciliary') || 1.6} />
          {/* Iris + Pupil */}
          <path id="iris" d="M290 198 L299 198 L299 238 L290 238 Z M290 274 L299 274 L299 314 L290 314 Z" fill="#446894" stroke={hiStroke('iris', '#202b43')} strokeWidth={hi('iris') || 1.5} />
          {/* Convex Lens with glassy shine */}
          <ellipse id="lens" cx="322" cy="256" rx="16" ry="44" fill="url(#td-lens-grad)" stroke={hiStroke('lens', '#3b7b9e')} strokeWidth={hi('lens') || 2.3} />
          <ellipse cx="316" cy="242" rx="4" ry="14" fill="#ffffff" opacity="0.7" />
          {/* Subtle light rays converging on retina */}
          <line x1="212" y1="226" x2="322" y2="232" stroke="#d99a1e" strokeWidth="1.6" strokeDasharray="4 3" />
          <line x1="212" y1="286" x2="322" y2="280" stroke="#d99a1e" strokeWidth="1.6" strokeDasharray="4 3" />
          <line x1="322" y1="232" x2="524" y2="256" stroke="#d99a1e" strokeWidth="1.6" strokeDasharray="4 3" />
          <line x1="322" y1="280" x2="524" y2="256" stroke="#d99a1e" strokeWidth="1.6" strokeDasharray="4 3" />
          <circle cx="524" cy="256" r="3.4" fill="#b83227" />
        </g>
      );

    case 'soil_layers':
      return (
        <g filter="url(#td-soft-shadow)">
          <clipPath id="td-soil-clip">
            <rect x="240" y="64" width="320" height="392" rx="10" />
          </clipPath>
          <g clipPath="url(#td-soil-clip)">
            {/* Sky gradient */}
            <rect x="240" y="64" width="320" height="62" fill="url(#td-sky-grad)" />
            {/* Soft distant cloud */}
            <ellipse cx="308" cy="88" rx="28" ry="10" fill="#ffffff" opacity="0.65" />
            <ellipse cx="326" cy="85" rx="18" ry="9" fill="#ffffff" opacity="0.65" />
            {/* Wavy organic soil horizons */}
            <path id="o_h" d="M240 116 Q296 108 350 118 T460 114 T560 116 L560 144 Q490 150 420 141 T240 144 Z" fill="#462d1b" stroke={hiStroke('o_h', '#2c1c10')} strokeWidth={hi('o_h') || 1} />
            <path id="a_h" d="M240 144 Q330 137 420 144 T560 142 L560 226 Q470 236 390 222 T240 226 Z" fill="url(#td-topsoil-grad)" stroke={hiStroke('a_h', '#3c2515')} strokeWidth={hi('a_h') || 1} />
            <path id="b_h" d="M240 226 Q320 216 400 228 T560 224 L560 308 Q465 316 375 304 T240 308 Z" fill="url(#td-subsoil-grad)" stroke={hiStroke('b_h', '#5e3b20')} strokeWidth={hi('b_h') || 1} />
            <path id="c_h" d="M240 308 Q330 298 420 310 T560 306 L560 388 Q460 398 360 382 T240 388 Z" fill="#b9a083" stroke={hiStroke('c_h', '#61513e')} strokeWidth={hi('c_h') || 1} />
            <path id="r_h" d="M240 386 Q340 376 440 390 T560 384 L560 456 L240 456 Z" fill="url(#td-bedrock-grad)" stroke={hiStroke('r_h', '#373b40')} strokeWidth={hi('r_h') || 1.2} />
            {/* Grass & turf */}
            <path d="M240 116 Q260 99 280 115 Q300 95 320 115 Q340 99 360 115 Q380 93 400 115 Q420 97 440 115 Q460 101 480 115 Q500 96 520 115 Q540 101 560 115 L560 124 Q400 128 240 123 Z" fill="#468e49" />
            {/* Little leafy shoot */}
            <path d="M446 115 L446 76" stroke="#2d6330" strokeWidth="3.2" strokeLinecap="round" />
            <ellipse cx="434" cy="89" rx="13" ry="6.2" transform="rotate(-24 434 89)" fill="#5aa85a" stroke="#2d6330" strokeWidth="0.9" />
            <ellipse cx="458" cy="85" rx="13" ry="6.2" transform="rotate(22 458 85)" fill="#4d944e" stroke="#2d6330" strokeWidth="0.9" />
            {/* Roots */}
            <g id="roots" stroke={hiStroke('roots', '#ebd4b2')} strokeWidth={hi('roots') ? 2.6 : 1.7} fill="none" strokeLinecap="round">
              <path d="M446 122 C442 156 426 178 408 206" />
              <path d="M446 122 C450 164 466 188 476 216" />
              <path d="M432 158 C416 168 402 174 394 186" />
              <path d="M458 164 C472 174 486 182 496 196" />
              <path d="M446 150 C444 188 440 212 436 232" />
              <path d="M312 122 C308 152 292 172 284 190" />
              <path d="M312 122 C320 156 332 174 342 188" />
            </g>
            {/* Weathered rocks in C Horizon */}
            <g fill="#816b55" opacity="0.72" stroke="#534232" strokeWidth="0.8">
              <ellipse cx="282" cy="332" rx="19" ry="10" transform="rotate(-6 282 332)" />
              <ellipse cx="348" cy="348" rx="25" ry="12" transform="rotate(5 348 348)" />
              <ellipse cx="416" cy="328" rx="17" ry="9" />
              <ellipse cx="496" cy="344" rx="27" ry="13" transform="rotate(-4 496 344)" />
              <ellipse cx="294" cy="366" rx="22" ry="10" transform="rotate(3 294 366)" />
              <ellipse cx="428" cy="364" rx="28" ry="11" transform="rotate(-3 428 364)" />
            </g>
            {/* Organic granules in A & B */}
            <g fill="#472c18" opacity="0.45">
              <circle cx="272" cy="176" r="3" />
              <circle cx="336" cy="166" r="2.5" />
              <circle cx="378" cy="198" r="3" />
              <circle cx="516" cy="168" r="3.5" />
              <circle cx="288" cy="260" r="3.5" />
              <circle cx="352" cy="246" r="2.5" />
              <circle cx="492" cy="272" r="4" />
              <circle cx="534" cy="248" r="2.8" />
            </g>
            {/* Bedrock cracks */}
            <path d="M240 416 L340 406 L412 428 L560 412 M300 388 L318 456 M460 388 L444 456" stroke="#3c4047" strokeWidth="1.6" fill="none" />
          </g>
          {/* Outer frame */}
          <rect x="240" y="64" width="320" height="392" rx="10" fill="none" stroke="#202b43" strokeWidth="2.2" />
          {/* Horizon letters */}
          {[
            { y: 134, t: 'O' },
            { y: 186, t: 'A' },
            { y: 268, t: 'B' },
            { y: 350, t: 'C' },
            { y: 424, t: 'R' },
          ].map((h) => (
            <g key={h.t}>
              <circle cx="258" cy={h.y - 4.5} r="10" fill="#202b43" opacity="0.52" />
              <text x="258" y={h.y} fontSize="11.5" fontWeight="700" textAnchor="middle" fill="#fffdf9" fontFamily="IBM Plex Mono, monospace">
                {h.t}
              </text>
            </g>
          ))}
        </g>
      );

    case 'india_map': {
      // Smooth official India outline projected from real lat/lon (67.2..98.4°E, 6.0..37.6°N)
      const INDIA_OUTLINE =
        'M300.1 71.8 Q305.2 69.4 311.4 70.6 Q317.6 71.8 325.5 79.2 Q333.4 86.6 339.6 87.2 Q345.8 87.8 354.2 85.9 Q362.7 84.1 365.0 89.7 Q367.3 95.2 362.8 102.0 Q358.2 108.7 360.4 114.8 Q362.7 120.9 358.2 124.6 Q353.7 128.3 354.9 133.2 Q356.0 138.1 362.8 141.8 Q369.5 145.5 374.6 149.2 Q379.7 152.9 374.6 160.2 Q369.5 167.6 375.7 173.8 Q381.9 179.9 394.3 183.2 Q406.7 186.6 419.1 190.6 Q431.6 194.6 445.7 196.4 Q459.8 198.3 459.6 193.4 Q459.5 188.5 462.1 183.7 Q464.8 178.9 467.1 183.4 Q469.3 187.9 468.5 190.4 Q467.6 192.8 473.2 194.0 Q478.9 195.2 487.4 194.9 Q495.8 194.6 500.4 194.0 Q504.9 193.4 504.9 188.8 Q504.9 184.2 512.2 179.9 Q519.5 175.6 527.4 170.7 Q535.3 165.8 543.2 165.8 Q551.1 165.8 557.6 172.2 Q564.1 178.7 561.0 184.2 Q557.9 189.7 552.2 192.1 Q546.6 194.6 543.2 198.3 Q539.8 202.0 537.0 206.9 Q534.2 211.8 533.7 217.9 Q533.1 224.1 529.7 227.4 Q526.3 230.8 522.3 231.2 Q518.4 231.5 517.8 242.2 Q517.3 253.0 514.5 253.6 Q511.6 254.2 509.4 248.9 Q507.1 243.7 507.4 236.3 Q507.7 229.0 505.1 229.6 Q502.6 230.2 500.9 236.1 Q499.2 241.9 496.9 238.5 Q494.7 235.1 495.9 229.9 Q497.0 224.7 502.1 220.4 Q507.1 216.1 499.8 215.5 Q492.5 214.9 486.3 213.4 Q480.1 211.8 479.5 207.5 Q478.9 203.2 473.9 201.3 Q468.8 199.5 464.3 204.4 Q459.8 209.4 463.1 215.5 Q466.5 221.6 467.6 228.3 Q468.8 235.1 469.4 243.1 Q469.9 251.1 464.9 254.8 Q459.8 258.5 453.6 259.1 Q447.3 259.7 445.1 265.2 Q442.8 270.8 437.8 276.0 Q432.7 281.2 425.4 287.0 Q418.0 292.9 411.8 299.6 Q405.6 306.4 399.4 311.3 Q393.2 316.2 387.0 322.9 Q380.8 329.7 376.0 337.7 Q371.2 345.7 371.4 354.6 Q371.5 363.5 369.1 371.4 Q366.7 379.4 366.7 388.3 Q366.7 397.2 362.8 404.0 Q358.8 410.8 353.5 413.6 Q348.1 416.3 344.4 420.4 Q340.7 424.5 337.0 421.9 Q333.4 419.3 329.8 410.4 Q326.1 401.5 321.6 391.4 Q317.1 381.3 313.7 373.3 Q310.3 365.3 306.1 353.6 Q301.8 342.0 300.1 337.7 Q298.4 333.4 295.3 324.2 Q292.2 315.0 289.9 302.2 Q287.7 289.5 287.7 281.4 Q287.7 273.2 286.9 265.5 Q286.0 257.9 283.1 255.4 Q280.2 253.0 278.6 258.2 Q277.0 263.4 271.1 266.4 Q265.2 269.3 258.1 263.9 Q251.1 258.5 247.7 254.5 Q244.3 250.5 250.8 246.5 Q257.3 242.5 248.0 242.2 Q238.7 241.9 236.9 237.9 Q235.1 233.9 243.1 229.0 Q251.1 224.1 259.0 223.2 Q266.9 222.3 264.6 214.6 Q262.4 206.9 256.8 200.4 Q251.1 194.0 260.1 186.7 Q269.1 179.3 278.1 173.4 Q287.2 167.6 293.4 160.8 Q299.6 154.1 303.0 149.2 Q306.3 144.3 308.0 139.4 Q309.7 134.5 307.4 128.3 Q305.2 122.2 301.8 115.5 Q298.4 108.7 294.5 103.8 Q290.6 98.8 287.8 92.7 Q284.9 86.6 290.0 80.4 Q295.1 74.3 300.1 71.8 Z';
      const SRI_LANKA_PATH =
        'M367.8 411.6 Q368.9 404.0 371.8 405.6 Q374.6 407.1 377.7 412.6 Q380.8 418.1 384.8 424.2 Q388.7 430.4 387.9 435.9 Q387.0 441.5 382.2 445.4 Q377.4 449.4 372.9 446.9 Q368.4 444.5 367.4 439.3 Q366.4 434.1 366.5 426.7 Q366.7 419.3 367.8 411.6 Z';
      const himalayaPeaks = [
        [314, 107], [329, 118], [346, 131], [362, 144], [380, 156],
        [402, 168], [424, 175], [448, 180], [472, 181], [496, 180],
        [520, 177], [538, 172],
      ];
      return (
        <g>
          <defs>
            <clipPath id="td-india-clip">
              <path d={INDIA_OUTLINE} />
            </clipPath>
            <linearGradient id="td-ocean-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d9ecfa" />
              <stop offset="100%" stopColor="#ebf5fc" />
            </linearGradient>
            <linearGradient id="td-india-land" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f6efd9" />
              <stop offset="60%" stopColor="#f2e6c8" />
              <stop offset="100%" stopColor="#ebdcb8" />
            </linearGradient>
            <linearGradient id="td-deccan-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e5be82" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#d9a45f" stopOpacity="0.72" />
            </linearGradient>
          </defs>

          {/* Atlas Ocean Frame */}
          <rect x="218" y="56" width="364" height="412" rx="14" fill="url(#td-ocean-grad)" stroke="#8cb3cc" strokeWidth="1.5" />

          {/* Subtle Latitude / Longitude Graticule */}
          <g stroke="#b6d2e4" strokeWidth="0.7" opacity="0.65">
            {[118, 177, 295, 354, 413].map((gy) => (
              <line key={`lat-${gy}`} x1="219" y1={gy} x2="581" y2={gy} />
            ))}
            {[256, 324, 392, 460, 528].map((gx) => (
              <line key={`lon-${gx}`} x1={gx} y1="57" x2={gx} y2="467" />
            ))}
          </g>

          {/* Soft landmass drop shadow */}
          <path d={INDIA_OUTLINE} fill="#7e9fb5" opacity="0.22" transform="translate(2.5 3.5)" />

          {/* Base India Landmass */}
          <path d={INDIA_OUTLINE} fill="url(#td-india-land)" />

          {/* Clipped Physical Features (stay 100% inside India's coastline!) */}
          <g clipPath="url(#td-india-clip)">
            {/* Indo-Gangetic Fertile Alluvial Plain */}
            <path
              d="M303.5 151.1 Q306.3 140.6 323.2 149.2 Q340.2 157.8 359.9 171.3 Q379.7 184.8 403.4 192.8 Q427.0 200.8 445.1 205.1 Q463.1 209.4 463.7 226.6 Q464.3 243.7 452.5 242.5 Q440.6 241.3 418.6 231.4 Q396.6 221.6 371.2 208.1 Q345.8 194.6 323.2 178.1 Q300.7 161.5 303.5 151.1 Z"
              fill="#cfe2b4"
              opacity="0.72"
            />
            {/* Thar Desert (organic sandy patch + dune waves) */}
            <g id="thar">
              <path
                d="M254.4 203.8 Q251.1 194.6 257.9 186.0 Q264.6 177.4 274.8 175.6 Q284.9 173.7 289.4 182.3 Q293.9 190.9 290.5 201.4 Q287.2 211.8 279.3 215.5 Q271.4 219.2 264.6 216.1 Q257.8 213.0 254.4 203.8 Z"
                fill="#eed08b"
                stroke={hiStroke('thar', '#c89b46')}
                strokeWidth={hi('thar') || 1.2}
                opacity="0.92"
              />
              <path d="M262 190 Q268 186 274 190 M265 200 Q272 196 280 200 M263 209 Q270 206 276 209" stroke="#c8953a" strokeWidth="1" fill="none" opacity="0.7" />
            </g>
            {/* Deccan Plateau (organic volcanic shield relief) */}
            <path
              id="deccan"
              d="M300.7 283.1 Q303.0 270.8 326.6 268.3 Q350.3 265.8 366.1 274.4 Q381.9 283.0 376.2 301.4 Q370.6 319.9 361.6 337.1 Q352.6 354.3 345.9 369.0 Q339.1 383.7 330.1 378.8 Q321.0 373.9 313.1 353.0 Q305.2 332.2 301.8 313.8 Q298.4 295.3 300.7 283.1 Z"
              fill="url(#td-deccan-grad)"
              stroke={hiStroke('deccan', '#b38137')}
              strokeWidth={hi('deccan') || 1.1}
            />
            {/* Western Ghats (continuous shaded green escarpment) */}
            <path
              id="ghats"
              d="M290.6 268.3 Q292.8 295.3 296.2 310.1 Q299.6 324.8 303.6 338.3 Q307.5 351.8 312.6 365.3 Q317.6 378.8 323.8 391.1 Q330.0 403.4 334.6 411.4 L339.1 419.3"
              fill="none"
              stroke={hiStroke('ghats', '#4e7535')}
              strokeWidth={hi('ghats') ? 7.5 : 5.6}
              strokeLinecap="round"
              opacity="0.88"
            />
            {/* Eastern Ghats (broken low hills) */}
            <path
              d="M418.0 288.0 Q402.2 302.7 394.3 310.0 Q386.4 317.4 377.4 328.4 Q368.4 339.5 363.9 349.4 Q359.4 359.2 356.0 367.8 L352.6 376.4"
              fill="none"
              stroke="#768f4d"
              strokeWidth="4"
              strokeDasharray="10 7"
              strokeLinecap="round"
              opacity="0.72"
            />
            {/* Himalayan Mountain Range Arc + miniature peak chevrons */}
            <g id="him">
              <path
                d="M300.7 101.3 Q325.5 113.6 336.8 123.4 Q348.1 133.2 361.6 143.1 Q375.2 152.9 392.1 161.5 Q409.0 170.1 427.1 175.0 Q445.1 179.9 459.8 180.5 Q474.4 181.1 492.4 181.1 Q510.5 181.1 526.3 176.8 L542.1 172.5"
                fill="none"
                stroke={hiStroke('him', '#9a7551')}
                strokeWidth={hi('him') ? 13 : 11}
                strokeLinecap="round"
                opacity="0.55"
              />
              {himalayaPeaks.map(([px, py], i) => (
                <path
                  key={i}
                  d={`M${px - 5} ${py + 3} L${px} ${py - 5} L${px + 5} ${py + 3}`}
                  fill="#855d38"
                  stroke="#5a3b20"
                  strokeWidth="0.8"
                  strokeLinejoin="round"
                />
              ))}
            </g>
            {/* Major Indian River Systems (clipped inside landmass!) */}
            <g id="ganga" fill="none" stroke={hiStroke('ganga', '#1f6fb2')} strokeLinecap="round" strokeLinejoin="round">
              {/* Indus */}
              <path d="M356.0 120.9 Q336.8 106.2 326.6 101.3 L316.5 96.4" strokeWidth={hi('ganga') ? 2.5 : 1.7} />
              {/* Ganga */}
              <path d="M356.0 145.5 Q345.8 162.7 356.0 176.8 Q366.1 190.9 377.7 201.2 Q389.3 211.4 402.6 210.4 Q415.8 209.4 428.8 211.2 Q441.7 213.0 450.1 219.8 Q458.6 226.6 460.3 238.8 L462.0 251.1" strokeWidth={hi('ganga') ? 3.2 : 2.3} />
              {/* Yamuna */}
              <path d="M350.3 144.3 Q336.8 172.5 341.3 181.1 Q345.8 189.7 356.0 195.8 Q366.1 202.0 377.7 206.7 L389.3 211.4" strokeWidth={hi('ganga') ? 2.4 : 1.6} />
              {/* Brahmaputra */}
              <path d="M546.6 172.5 Q535.3 184.8 524.0 190.9 Q512.8 197.1 500.4 200.1 Q488.0 203.2 483.8 206.9 L479.5 210.6" strokeWidth={hi('ganga') ? 2.9 : 2.1} />
              {/* Narmada & Tapi (west-flowing) */}
              <path d="M385.3 245.0 Q359.4 241.3 344.1 246.2 Q328.9 251.1 315.9 253.6 Q303.0 256.0 295.6 256.6 L288.3 257.3" strokeWidth={hi('ganga') ? 2.2 : 1.5} />
              <path d="M348.1 256.0 Q325.5 264.6 314.2 264.0 Q303.0 263.4 295.1 263.4 L287.2 263.4" strokeWidth={hi('ganga') ? 2 : 1.3} />
              {/* Mahanadi, Godavari, Krishna, Kaveri (east-flowing) */}
              <path d="M388.7 270.8 Q411.2 262.2 419.7 266.5 Q428.2 270.8 434.9 272.6 L441.7 274.4" strokeWidth={hi('ganga') ? 2.2 : 1.5} />
              <path d="M296.2 279.4 Q325.5 289.2 340.1 291.0 Q354.8 292.9 366.1 300.2 Q377.4 307.6 385.3 311.9 L393.2 316.2" strokeWidth={hi('ganga') ? 2.7 : 1.9} />
              <path d="M298.4 303.9 Q325.5 319.9 337.9 322.9 Q350.3 326.0 362.8 326.6 Q375.2 327.2 378.0 328.4 L380.8 329.7" strokeWidth={hi('ganga') ? 2.5 : 1.8} />
              <path d="M318.8 371.5 Q336.8 376.4 345.2 383.1 Q353.7 389.9 359.9 390.5 L366.1 391.1" strokeWidth={hi('ganga') ? 2.2 : 1.5} />
            </g>
          </g>

          {/* Crisp India Border Stroke */}
          <path d={INDIA_OUTLINE} fill="none" stroke="#3c342a" strokeWidth="1.65" strokeLinejoin="round" />

          {/* Sri Lanka Context */}
          <path d={SRI_LANKA_PATH} fill="#e6e1d4" stroke="#7d7465" strokeWidth="1.1" strokeLinejoin="round" />
          <text x="378" y="431" fontSize="6.8" fontWeight="600" fill="#686054" textAnchor="middle" fontStyle="italic">Sri Lanka</text>

          {/* Lakshadweep Coral Islands */}
          <g id="laksh" fill="#dfd2b4" stroke={hiStroke('laksh', '#4b4134')} strokeWidth={hi('laksh') || 0.9}>
            <circle cx="280.2" cy="393.9" r="2.1" />
            <circle cx="285.4" cy="400.9" r="2.3" />
            <circle cx="286.9" cy="387.2" r="2.0" />
            <circle cx="289.8" cy="389.9" r="1.7" />
            <circle cx="290.0" cy="422.0" r="1.8" />
          </g>

          {/* Andaman & Nicobar Archipelago */}
          <g id="bob" fill="#dfd2b4" stroke={hiStroke('bob', '#4b4134')} strokeWidth={hi('bob') || 0.9}>
            <ellipse cx="513.3" cy="360.4" rx="2.6" ry="5.5" transform="rotate(-12 513.3 360.4)" />
            <ellipse cx="512.2" cy="369.0" rx="2.8" ry="6.2" transform="rotate(-10 512.2 369.0)" />
            <ellipse cx="511.6" cy="379.5" rx="2.6" ry="5.8" transform="rotate(-8 511.6 379.5)" />
            <ellipse cx="509.4" cy="392.2" rx="2.4" ry="4.2" />
            <circle cx="512.8" cy="410.8" r="2.3" />
            <ellipse cx="520.7" cy="425.5" rx="2.1" ry="3.8" transform="rotate(-14 520.7 425.5)" />
            <ellipse cx="524.0" cy="437.2" rx="2.5" ry="4.5" transform="rotate(-16 524.0 437.2)" />
          </g>

          {/* Exact Tropic of Cancer (23½°N) */}
          <line
            id="tropic"
            x1="222"
            y1="236"
            x2="578"
            y2="236"
            stroke={hiStroke('tropic', '#b83227')}
            strokeWidth={hi('tropic') || 1.4}
            strokeDasharray="5.5 3.5"
          />
          <text x="572" y="232" fontSize="8" fontWeight="700" fill="#a8281d" textAnchor="end">23½°N</text>

          {/* Clean Atlas Water Labels */}
          <text x="262" y="325" fontSize="9.5" fontWeight="600" fontStyle="italic" fill="#326487" textAnchor="middle" fontFamily="Georgia, serif">
            Arabian Sea
          </text>
          <text x="448" y="346" fontSize="9.5" fontWeight="600" fontStyle="italic" fill="#326487" textAnchor="middle" fontFamily="Georgia, serif">
            Bay of Bengal
          </text>
          <text x="348" y="456" fontSize="10" fontWeight="600" fontStyle="italic" fill="#326487" textAnchor="middle" fontFamily="Georgia, serif">
            Indian Ocean
          </text>

          {/* Subtle degree border ticks for textbook atlas look */}
          <g fontSize="7.4" fontWeight="600" fill="#4f6f85" fontFamily="monospace">
            <text x="223" y="72">37°N</text>
            <text x="223" y="458">8°N</text>
            <text x="256" y="464" textAnchor="middle">68°E</text>
            <text x="528" y="464" textAnchor="middle">97°E</text>
          </g>

          {/* Compass Rose tucked neatly in clear top-left corner (zero overlap with island leader lines) */}
          <g transform="translate(248 104)">
            <circle cx="0" cy="0" r="15" fill="#fffdf9" fillOpacity="0.94" stroke="#5a6575" strokeWidth="1" />
            <polygon points="0,-12 3.5,0 0,-2 -3.5,0" fill="#641c32" />
            <polygon points="0,12 3.5,0 0,2 -3.5,0" fill="#94a3b8" />
            <polygon points="12,0 0,-2.5 2,0 0,2.5" fill="#94a3b8" />
            <polygon points="-12,0 0,-2.5 -2,0 0,2.5" fill="#94a3b8" />
            <text x="0" y="-17.5" fontSize="8.5" fontWeight="700" fill="#202b43" textAnchor="middle">N</text>
          </g>
        </g>
      );
    }

    case 'earth_layers':
      return (
        <g filter="url(#td-soft-shadow)">
          {/* Full cutaway sphere */}
          <circle id="crust" cx="400" cy="260" r="182" fill="url(#td-earth-ocean)" stroke={hiStroke('crust', '#202b43')} strokeWidth={hi('crust') || 3.5} />
          {/* Land silhouette patches on globe */}
          <path d="M294 148 Q336 164 352 214 Q326 244 294 236 Q268 202 294 148 Z" fill="#5e9658" opacity="0.88" />
          <path d="M262 288 Q304 282 326 322 Q314 368 286 376 Q254 338 262 288 Z" fill="#5e9658" opacity="0.88" />
          <path d="M342 368 Q366 364 374 398 Q352 414 342 390 Z" fill="#73aa68" opacity="0.8" />
          {/* Atmosphere soft rim */}
          <circle cx="400" cy="260" r="182" fill="none" stroke="#93c5fd" strokeWidth="4" opacity="0.28" />
          {/* Cutaway wedge revealing interior */}
          <path d="M400 260 L400 78 A182 182 0 0 1 582 260 Z" fill="#9c371c" stroke="#202b43" strokeWidth="2.4" />
          {/* Mantle ring with thermal gradient */}
          <path id="mantle" d="M400 260 L400 94 A166 166 0 0 1 566 260 Z" fill="url(#td-mantle-grad)" stroke={hiStroke('mantle', '#7d2f12')} strokeWidth={hi('mantle') || 1.6} />
          {/* Outer core */}
          <path id="outer_core" d="M400 260 L400 176 A84 84 0 0 1 484 260 Z" fill="url(#td-outer-core)" stroke={hiStroke('outer_core', '#a87010')} strokeWidth={hi('outer_core') || 1.8} />
          {/* Inner core */}
          <path id="inner_core" d="M400 260 L400 218 A42 42 0 0 1 442 260 Z" fill="url(#td-inner-core)" stroke={hiStroke('inner_core', '#c49621')} strokeWidth={hi('inner_core') || 2} />
          {/* Depth labels inside cut */}
          <text x="412" y="106" fontSize="9.5" fontWeight="700" fill="#fffdf9" fontFamily="IBM Plex Mono, monospace">Crust</text>
          <text x="416" y="144" fontSize="10" fontWeight="700" fill="#fffdf9" fontFamily="IBM Plex Mono, monospace">Mantle</text>
          <text x="414" y="202" fontSize="9.5" fontWeight="700" fill="#522c04" fontFamily="IBM Plex Mono, monospace">Outer Core</text>
          <text x="405" y="248" fontSize="8.5" fontWeight="700" fill="#522c04" fontFamily="IBM Plex Mono, monospace">Inner</text>
        </g>
      );

    case 'vernier_callipers': {
      // Map reading 0..42 mm into pixel shift (1 mm = 6.2 px)
      const pxPerMm = 6.2;
      const shift = Math.max(0, Math.min(42, vernierReadingMm)) * pxPerMm;
      const mainStartX = 266;
      const jawZeroX = 248;
      return (
        <g>
          {/* Main beam scale */}
          <rect id="main_scale" x="234" y="206" width="330" height="50" rx="3" fill="#dfe4eb" stroke={hiStroke('main_scale', '#334155')} strokeWidth={hi('main_scale') || 2} />
          {/* Depth rod extending to the right (clamped before callout box edge at x=638) */}
          <rect id="depth_rod" x={Math.min(560, jawZeroX + shift + 82)} y="226" width={Math.max(24, Math.min(622, 564 + shift * 0.22) - Math.min(560, jawZeroX + shift + 82))} height="10" fill="#9aa6b5" stroke={hiStroke('depth_rod', '#334155')} strokeWidth={hi('depth_rod') || 1.5} />
          {/* Fixed jaw (left) */}
          <path id="ext_jaws" d="M234 206 L234 366 L248 332 L248 256 Z" fill="#cfd6df" stroke={hiStroke('ext_jaws', '#334155')} strokeWidth={hi('ext_jaws') || 2} />
          <path id="int_jaws" d="M234 206 L234 146 L248 164 L248 206 Z" fill="#cfd6df" stroke={hiStroke('int_jaws', '#334155')} strokeWidth={hi('int_jaws') || 2} />
          {/* Main scale graduations (0..4.5 cm = 45 mm) */}
          {Array.from({ length: 46 }, (_, mm) => {
            const x = mainStartX + mm * pxPerMm;
            if (x > 558) return null;
            const isCm = mm % 10 === 0;
            const isHalf = mm % 5 === 0 && !isCm;
            const tickH = isCm ? 18 : isHalf ? 13 : 8;
            return (
              <g key={mm}>
                <line x1={x} y1={256} x2={x} y2={256 - tickH} stroke="#1e293b" strokeWidth={isCm ? 1.5 : 0.9} />
                {isCm && (
                  <text x={x} y={232} fontSize="10" fontWeight="700" fill="#1e293b" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">
                    {mm / 10}
                  </text>
                )}
              </g>
            );
          })}
          {/* Measured cylinder preview between jaws when shift > 6 */}
          {shift > 6 && (
            <rect
              x={jawZeroX}
              y="296"
              width={shift}
              height="32"
              rx="4"
              fill="#d4af61"
              opacity="0.72"
              stroke="#8c6419"
              strokeWidth="1.5"
            />
          )}
          {/* Sliding Vernier jaw assembly */}
          <g transform={`translate(${shift}, 0)`}>
            <path d="M248 206 L248 164 L262 146 L262 206 Z" fill="#b8c4d1" stroke="#334155" strokeWidth="2" />
            <path d="M248 256 L248 332 L262 366 L262 256 Z" fill="#b8c4d1" stroke="#334155" strokeWidth="2" />
            <rect id="vernier_scale" x="248" y="256" width="84" height="32" rx="2" fill="#e8edf3" stroke={hiStroke('vernier_scale', '#334155')} strokeWidth={hi('vernier_scale') || 1.9} />
            {/* 10 Vernier divisions = 9 mm = 9 * pxPerMm */}
            {Array.from({ length: 11 }, (_, i) => {
              const vx = mainStartX + i * pxPerMm * 0.9;
              const isMajor = i === 0 || i === 5 || i === 10;
              return (
                <g key={i}>
                  <line x1={vx} y1={256} x2={vx} y2={256 + (isMajor ? 14 : 9)} stroke="#641c32" strokeWidth={isMajor ? 1.5 : 0.9} />
                  {(i === 0 || i === 5 || i === 10) && (
                    <text x={vx} y={282} fontSize="8.5" fontWeight="700" fill="#641c32" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">
                      {i}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </g>
      );
    }

    case 'distillation':
      return (
        <g>
          {/* Tripod & wire gauze */}
          <path d="M272 332 L364 332 M282 332 L262 414 M354 332 L374 414" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
          <line x1="274" y1="328" x2="362" y2="328" stroke="#64748b" strokeWidth="4" strokeDasharray="4 2" />
          {/* Bunsen burner & flame */}
          <g id="burner">
            <rect x="298" y="404" width="40" height="10" rx="2" fill="#475569" stroke={hiStroke('burner', '#1e293b')} strokeWidth={hi('burner') || 1.4} />
            <rect x="311" y="362" width="14" height="42" fill="#64748b" stroke="#1e293b" strokeWidth="1.4" />
            <path d="M318 332 C308 346 310 358 318 362 C326 358 328 346 318 332 Z" fill="#f59e0b" />
            <path d="M318 342 C313 350 314 358 318 360 C322 358 323 350 318 342 Z" fill="#60a5fa" />
          </g>
          {/* Round-bottom flask */}
          <g id="flask">
            <circle cx="318" cy="274" r="52" fill="#eef6fc" stroke={hiStroke('flask', '#334155')} strokeWidth={hi('flask') || 2.4} />
            <path d="M270 282 A48 48 0 0 0 366 282 Z" fill="#8fd0ec" opacity="0.82" />
            {/* Bubbles */}
            <circle cx="304" cy="296" r="3" fill="#fff" opacity="0.8" />
            <circle cx="328" cy="288" r="4" fill="#fff" opacity="0.8" />
            <circle cx="318" cy="306" r="2.5" fill="#fff" opacity="0.8" />
            {/* Flask neck */}
            <rect x="304" y="160" width="28" height="66" fill="#eef6fc" stroke="#334155" strokeWidth="2.2" />
            {/* Rubber stopper */}
            <rect x="302" y="148" width="32" height="14" rx="2" fill="#7c5646" stroke="#3e271f" strokeWidth="1.4" />
          </g>
          {/* Thermometer */}
          <g id="thermo">
            <rect x="315" y="106" width="6" height="92" rx="3" fill="#fffdf9" stroke={hiStroke('thermo', '#334155')} strokeWidth={hi('thermo') || 1.4} />
            <line x1="318" y1="126" x2="318" y2="196" stroke="#d93838" strokeWidth="2.4" />
            <circle cx="318" cy="198" r="5" fill="#d93838" />
          </g>
          {/* Liebig Condenser angled tube */}
          <g id="condenser">
            {/* Cooling water jacket */}
            <polygon points="366,184 504,264 490,288 352,208" fill="#bfdbfe" opacity="0.65" stroke={hiStroke('condenser', '#2563eb')} strokeWidth={hi('condenser') || 2} />
            {/* Inner vapor tube */}
            <line x1="332" y1="184" x2="526" y2="298" stroke="#334155" strokeWidth="9" strokeLinecap="round" />
            <line x1="332" y1="184" x2="526" y2="298" stroke="#f8fafc" strokeWidth="5.5" strokeLinecap="round" />
          </g>
          {/* Water in/out nozzles */}
          <g id="water_flow" stroke={hiStroke('water_flow', '#1d4ed8')} strokeWidth={hi('water_flow') || 2.2} fill="none">
            <path d="M472 280 L472 308" markerStart="url(#td-arrow-blue)" />
            <path d="M382 194 L382 166" markerEnd="url(#td-arrow-blue)" />
          </g>
          {/* Conical receiving flask */}
          <g id="distillate">
            <path d="M514 294 L538 294 L538 326 L568 408 L484 408 L514 326 Z" fill="#eef6fc" stroke={hiStroke('distillate', '#334155')} strokeWidth={hi('distillate') || 2.2} />
            <path d="M498 372 L554 372 L565 405 L487 405 Z" fill="#7ec9e8" opacity="0.82" />
            {/* Dripping distillate droplet */}
            <circle cx="526" cy="340" r="3.5" fill="#2b8cb8" />
          </g>
        </g>
      );

    case 'titration':
      return (
        <g>
          {/* Retort stand base & rod */}
          <rect x="292" y="418" width="178" height="14" rx="3" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
          <rect x="314" y="88" width="10" height="330" fill="#64748b" stroke="#1e293b" strokeWidth="1.4" />
          {/* Clamp arm */}
          <g id="clamp">
            <rect x="310" y="196" width="96" height="12" rx="2" fill="#475569" stroke={hiStroke('clamp', '#1e293b')} strokeWidth={hi('clamp') || 1.5} />
            <rect x="398" y="190" width="36" height="24" rx="4" fill="none" stroke="#334155" strokeWidth="3.5" />
          </g>
          {/* Graduated burette */}
          <g id="burette">
            <rect x="404" y="86" width="24" height="184" fill="#f1f7fc" stroke={hiStroke('burette', '#334155')} strokeWidth={hi('burette') || 2} />
            {/* Liquid inside burette */}
            <rect x="406" y="120" width="20" height="148" fill="#60b0dc" opacity="0.72" />
            {/* Graduation ticks */}
            {Array.from({ length: 12 }, (_, i) => (
              <line key={i} x1="404" y1={104 + i * 14} x2={i % 2 === 0 ? 416 : 411} y2={104 + i * 14} stroke="#1e293b" strokeWidth="1.1" />
            ))}
            {/* Tapered nozzle tip */}
            <polygon points="404,270 428,270 419,302 413,302" fill="#f1f7fc" stroke="#334155" strokeWidth="1.8" />
          </g>
          {/* Stopcock tap */}
          <g id="stopcock">
            <rect x="394" y="274" width="44" height="9" rx="3" fill="#641c32" stroke={hiStroke('stopcock', '#3b0e1c')} strokeWidth={hi('stopcock') || 1.4} />
            <circle cx="416" cy="278.5" r="5" fill="#d4af61" />
          </g>
          {/* Falling droplet */}
          <path d="M416 310 C412 318 412 324 416 324 C420 324 420 318 416 310 Z" fill="#3a92c4" />
          {/* White porcelain tile */}
          <rect id="tile" x="358" y="408" width="116" height="10" rx="2" fill="#ffffff" stroke={hiStroke('tile', '#94a3b8')} strokeWidth={hi('tile') || 1.8} />
          {/* Conical flask & indicator solution */}
          <g id="conical">
            <path d="M402 316 L430 316 L430 342 L462 406 L370 406 L402 342 Z" fill="#f8fafc" stroke={hiStroke('conical', '#334155')} strokeWidth={hi('conical') || 2.2} />
            <path d="M385 378 L447 378 L460 404 L372 404 Z" fill="#f4a6c1" opacity="0.82" />
            <ellipse cx="416" cy="378" rx="31" ry="4" fill="#ec7ea4" opacity="0.7" />
          </g>
        </g>
      );

    case 'trig_unit_circle':
      return (
        <g>
          {/* Axes */}
          <line x1="230" y1="260" x2="570" y2="260" stroke="#475569" strokeWidth="1.8" markerEnd="url(#td-arrow-dark)" />
          <line x1="400" y1="430" x2="400" y2="90" stroke="#475569" strokeWidth="1.8" markerEnd="url(#td-arrow-dark)" />
          {/* Quadrant tint arcs */}
          <path id="q1" d="M400 260 L525 260 A125 125 0 0 0 400 135 Z" fill="#fef3c7" opacity={highlightPart === 'q1' ? 0.9 : 0.45} stroke={hiStroke('q1', 'none')} strokeWidth={hi('q1')} />
          <path id="q2" d="M400 260 L400 135 A125 125 0 0 0 275 260 Z" fill="#dbeafe" opacity={highlightPart === 'q2' ? 0.9 : 0.45} stroke={hiStroke('q2', 'none')} strokeWidth={hi('q2')} />
          <path id="q3" d="M400 260 L275 260 A125 125 0 0 0 400 385 Z" fill="#dcfce7" opacity={highlightPart === 'q3' ? 0.9 : 0.45} stroke={hiStroke('q3', 'none')} strokeWidth={hi('q3')} />
          <path id="q4" d="M400 260 L400 385 A125 125 0 0 0 525 260 Z" fill="#fce7f3" opacity={highlightPart === 'q4' ? 0.9 : 0.45} stroke={hiStroke('q4', 'none')} strokeWidth={hi('q4')} />
          {/* Main circle */}
          <circle cx="400" cy="260" r="125" fill="none" stroke="#202b43" strokeWidth="2.4" />
          {/* Right triangle for theta = 50 deg */}
          <line id="radius" x1="400" y1="260" x2="480" y2="164" stroke={hiStroke('radius', '#641c32')} strokeWidth={hi('radius') || 3} />
          <line x1="480" y1="164" x2="480" y2="260" stroke="#2563eb" strokeWidth="2.4" strokeDasharray="4 3" />
          <line x1="400" y1="260" x2="480" y2="260" stroke="#b45309" strokeWidth="2.8" />
          {/* Angle arc */}
          <path d="M428 260 A28 28 0 0 0 418 238" fill="none" stroke="#641c32" strokeWidth="1.8" />
          <text x="432" y="250" fontSize="11" fontWeight="700" fill="#641c32">θ</text>
          {/* Point */}
          <circle id="pt" cx="480" cy="164" r="6" fill="#641c32" stroke={hiStroke('pt', '#ffffff')} strokeWidth={hi('pt') || 2} />
          {/* Quadrant ASTC stamps */}
          <text x="448" y="214" fontSize="12" fontWeight="700" textAnchor="middle" fill="#92400e">I · All +</text>
          <text x="342" y="214" fontSize="12" fontWeight="700" textAnchor="middle" fill="#1e40af">II · Sin +</text>
          <text x="342" y="318" fontSize="12" fontWeight="700" textAnchor="middle" fill="#166534">III · Tan +</text>
          <text x="458" y="318" fontSize="12" fontWeight="700" textAnchor="middle" fill="#9d174d">IV · Cos +</text>
          {/* Axis endpoints */}
          <text x="536" y="274" fontSize="10" fontWeight="600" fill="#334155">(1, 0)</text>
          <text x="236" y="274" fontSize="10" fontWeight="600" fill="#334155">(-1, 0)</text>
          <text x="406" y="128" fontSize="10" fontWeight="600" fill="#334155">(0, 1)</text>
          <text x="406" y="400" fontSize="10" fontWeight="600" fill="#334155">(0, -1)</text>
        </g>
      );

    case 'circular_flow':
      return (
        <g>
          {/* Outer real flow arcs */}
          <path id="factor_flow" d="M280 218 C280 120 520 120 520 218" fill="none" stroke={hiStroke('factor_flow', '#2b76b9')} strokeWidth={hi('factor_flow') || 3.2} markerEnd="url(#td-arrow-blue)" />
          <path id="goods_flow" d="M520 302 C520 400 280 400 280 302" fill="none" stroke={hiStroke('goods_flow', '#2b76b9')} strokeWidth={hi('goods_flow') || 3.2} markerEnd="url(#td-arrow-blue)" />
          {/* Inner money flow arcs */}
          <path id="factor_pay" d="M492 224 C492 178 308 178 308 224" fill="none" stroke={hiStroke('factor_pay', '#c48f3d')} strokeWidth={hi('factor_pay') || 2.8} strokeDasharray="6 4" markerEnd="url(#td-arrow-dark)" />
          <path id="spending" d="M308 296 C308 342 492 342 492 296" fill="none" stroke={hiStroke('spending', '#c48f3d')} strokeWidth={hi('spending') || 2.8} strokeDasharray="6 4" markerEnd="url(#td-arrow-dark)" />
          {/* Sector boxes */}
          <g id="households">
            <rect x="218" y="220" width="124" height="80" rx="14" fill="#f8efd6" stroke={hiStroke('households', '#641c32')} strokeWidth={hi('households') || 2.4} />
            <text x="280" y="255" fontSize="13" fontWeight="700" textAnchor="middle" fill="#202b43">Households</text>
            <text x="280" y="274" fontSize="10" textAnchor="middle" fill="#475569">Consumers &amp; Owners</text>
          </g>
          <g id="firms">
            <rect x="458" y="220" width="124" height="80" rx="14" fill="#e6eff8" stroke={hiStroke('firms', '#202b43')} strokeWidth={hi('firms') || 2.4} />
            <text x="520" y="255" fontSize="13" fontWeight="700" textAnchor="middle" fill="#202b43">Firms</text>
            <text x="520" y="274" fontSize="10" textAnchor="middle" fill="#475569">Producers &amp; Employers</text>
          </g>
        </g>
      );

    case 'govt_branches':
      return (
        <g>
          {/* Triangle of checks & balances */}
          <polygon id="checks" points="400,152 292,326 508,326" fill="#faf2e3" stroke={hiStroke('checks', '#d4af61')} strokeWidth={hi('checks') || 2.4} strokeDasharray="5 4" />
          <text x="400" y="266" fontSize="11" fontWeight="700" textAnchor="middle" fill="#641c32">Checks &amp;</text>
          <text x="400" y="281" fontSize="11" fontWeight="700" textAnchor="middle" fill="#641c32">Balances</text>
          {/* Constitutional base */}
          <rect id="const" x="235" y="400" width="330" height="44" rx="10" fill="#202b43" stroke={hiStroke('const', '#d4af61')} strokeWidth={hi('const') || 2} />
          <text x="400" y="427" fontSize="13" fontWeight="700" textAnchor="middle" fill="#f5ebd7">THE CONSTITUTION (Supreme Law)</text>
          {/* Support pillars */}
          <line x1="292" y1="364" x2="292" y2="400" stroke="#475569" strokeWidth="3" />
          <line x1="508" y1="364" x2="508" y2="400" stroke="#475569" strokeWidth="3" />
          <line x1="400" y1="184" x2="400" y2="400" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 4" />
          {/* Branch nodes */}
          <g id="leg">
            <rect x="318" y="106" width="164" height="72" rx="14" fill="#f8efd6" stroke={hiStroke('leg', '#641c32')} strokeWidth={hi('leg') || 2.4} />
            <text x="400" y="138" fontSize="13" fontWeight="700" textAnchor="middle" fill="#202b43">Legislature</text>
            <text x="400" y="156" fontSize="10" textAnchor="middle" fill="#475569">Makes Laws &amp; Budgets</text>
          </g>
          <g id="exec">
            <rect x="218" y="294" width="148" height="70" rx="14" fill="#e6eff8" stroke={hiStroke('exec', '#2b5876')} strokeWidth={hi('exec') || 2.4} />
            <text x="292" y="325" fontSize="13" fontWeight="700" textAnchor="middle" fill="#202b43">Executive</text>
            <text x="292" y="343" fontSize="10" textAnchor="middle" fill="#475569">Enforces Laws</text>
          </g>
          <g id="jud">
            <rect x="434" y="294" width="148" height="70" rx="14" fill="#e9f5ec" stroke={hiStroke('jud', '#2f6f4e')} strokeWidth={hi('jud') || 2.4} />
            <text x="508" y="325" fontSize="13" fontWeight="700" textAnchor="middle" fill="#202b43">Judiciary</text>
            <text x="508" y="343" fontSize="10" textAnchor="middle" fill="#475569">Interprets Laws</text>
          </g>
        </g>
      );

    case 'cpu_architecture':
      return (
        <g>
          {/* CPU Outer Box */}
          <rect x="318" y="128" width="164" height="176" rx="14" fill="#faf2e3" stroke="#641c32" strokeWidth="2.4" strokeDasharray="6 4" />
          <text x="400" y="148" fontSize="11" fontWeight="700" textAnchor="middle" fill="#641c32">CENTRAL PROCESSING UNIT</text>
          {/* CU */}
          <g id="cu">
            <rect x="334" y="158" width="132" height="54" rx="8" fill="#ffffff" stroke={hiStroke('cu', '#202b43')} strokeWidth={hi('cu') || 2} />
            <text x="400" y="182" fontSize="12" fontWeight="700" textAnchor="middle" fill="#202b43">Control Unit (CU)</text>
            <text x="400" y="198" fontSize="9.5" textAnchor="middle" fill="#64748b">Fetch · Decode · Execute</text>
          </g>
          {/* ALU */}
          <g id="alu">
            <rect x="334" y="226" width="132" height="54" rx="8" fill="#ffffff" stroke={hiStroke('alu', '#202b43')} strokeWidth={hi('alu') || 2} />
            <text x="400" y="250" fontSize="12" fontWeight="700" textAnchor="middle" fill="#202b43">ALU &amp; Registers</text>
            <text x="400" y="266" fontSize="9.5" textAnchor="middle" fill="#64748b">Arithmetic &amp; Logic Ops</text>
          </g>
          {/* Input & Output */}
          <g id="input">
            <rect x="206" y="206" width="84" height="72" rx="10" fill="#e6eff8" stroke={hiStroke('input', '#2b5876')} strokeWidth={hi('input') || 2} />
            <text x="248" y="238" fontSize="12" fontWeight="700" textAnchor="middle" fill="#202b43">Input</text>
            <text x="248" y="254" fontSize="9" textAnchor="middle" fill="#475569">Keyboard, Mic</text>
          </g>
          <g id="output">
            <rect x="510" y="206" width="84" height="72" rx="10" fill="#e9f5ec" stroke={hiStroke('output', '#2f6f4e')} strokeWidth={hi('output') || 2} />
            <text x="552" y="238" fontSize="12" fontWeight="700" textAnchor="middle" fill="#202b43">Output</text>
            <text x="552" y="254" fontSize="9" textAnchor="middle" fill="#475569">Screen, Audio</text>
          </g>
          {/* Primary Memory & Storage */}
          <g id="memory">
            <rect x="318" y="340" width="136" height="60" rx="10" fill="#f3e8ff" stroke={hiStroke('memory', '#6b21a8')} strokeWidth={hi('memory') || 2} />
            <text x="386" y="366" fontSize="12" fontWeight="700" textAnchor="middle" fill="#202b43">Primary RAM</text>
            <text x="386" y="382" fontSize="9.5" textAnchor="middle" fill="#475569">Volatile Fast Memory</text>
          </g>
          <g id="storage">
            <rect x="478" y="340" width="114" height="60" rx="10" fill="#e2e8f0" stroke={hiStroke('storage', '#334155')} strokeWidth={hi('storage') || 2} />
            <text x="535" y="366" fontSize="11.5" fontWeight="700" textAnchor="middle" fill="#202b43">SSD / HDD</text>
            <text x="535" y="382" fontSize="9" textAnchor="middle" fill="#475569">Permanent Storage</text>
          </g>
          {/* Data buses */}
          <line x1="290" y1="242" x2="318" y2="242" stroke="#202b43" strokeWidth="2.4" markerEnd="url(#td-arrow-dark)" />
          <line x1="482" y1="242" x2="510" y2="242" stroke="#202b43" strokeWidth="2.4" markerEnd="url(#td-arrow-dark)" />
          <line x1="386" y1="304" x2="386" y2="340" stroke="#202b43" strokeWidth="2.4" markerEnd="url(#td-arrow-dark)" markerStart="url(#td-arrow-dark)" />
          <line x1="454" y1="370" x2="478" y2="370" stroke="#475569" strokeWidth="2.2" markerEnd="url(#td-arrow-dark)" markerStart="url(#td-arrow-dark)" />
          <line x1="400" y1="212" x2="400" y2="226" stroke="#641c32" strokeWidth="2" markerEnd="url(#td-arrow-dark)" markerStart="url(#td-arrow-dark)" />
        </g>
      );

    case 'freytag_plot':
      return (
        <g>
          {/* Subtle grid baseline */}
          <line x1="214" y1="398" x2="586" y2="398" stroke="#94a3b8" strokeWidth="1.8" markerEnd="url(#td-arrow-dark)" />
          <line x1="214" y1="398" x2="214" y2="96" stroke="#94a3b8" strokeWidth="1.8" markerEnd="url(#td-arrow-dark)" />
          <text x="206" y="106" fontSize="9.5" textAnchor="end" fill="#64748b">Tension</text>
          <text x="582" y="416" fontSize="9.5" textAnchor="end" fill="#64748b">Story Progress →</text>
          {/* Filled pyramid backdrop */}
          <polygon points="222,374 294,344 400,122 506,344 576,374 576,398 222,398" fill="#f8efd6" opacity="0.65" />
          {/* Plot segments */}
          <line id="expo" x1="222" y1="374" x2="294" y2="344" stroke={hiStroke('expo', '#3b82f6')} strokeWidth={hi('expo') || 4} strokeLinecap="round" />
          <line id="rising" x1="294" y1="344" x2="400" y2="122" stroke={hiStroke('rising', '#d97706')} strokeWidth={hi('rising') || 4} strokeLinecap="round" />
          <line id="falling" x1="400" y1="122" x2="506" y2="344" stroke={hiStroke('falling', '#0d9488')} strokeWidth={hi('falling') || 4} strokeLinecap="round" />
          <line id="res" x1="506" y1="344" x2="576" y2="374" stroke={hiStroke('res', '#475569')} strokeWidth={hi('res') || 4} strokeLinecap="round" />
          {/* Key stage dots */}
          <circle id="inciting" cx="294" cy="344" r="6" fill="#2563eb" stroke={hiStroke('inciting', '#ffffff')} strokeWidth={hi('inciting') || 2} />
          <circle id="climax" cx="400" cy="122" r="8" fill="#641c32" stroke={hiStroke('climax', '#ffffff')} strokeWidth={hi('climax') || 2.5} />
          <circle cx="506" cy="344" r="5" fill="#0f766e" stroke="#ffffff" strokeWidth="1.8" />
        </g>
      );

    case 'plant_cell':
      return (
        <g filter="url(#td-soft-shadow)">
          {/* Outer Cellulose Cell Wall */}
          <path id="wall" d="M 272 110 L 528 110 Q 560 110 562 146 L 566 362 Q 566 402 528 408 L 274 408 Q 238 406 238 368 L 240 148 Q 240 110 272 110 Z" fill="#6b8f47" stroke={hiStroke('wall', '#3a5722')} strokeWidth={hi('wall') || 4} />
          {/* Plasma Membrane */}
          <path id="membrane" d="M 280 124 L 520 124 Q 546 124 548 152 L 552 356 Q 552 390 520 394 L 282 394 Q 252 392 252 360 L 254 154 Q 254 124 280 124 Z" fill="#eef7d8" stroke={hiStroke('membrane', '#a3b868')} strokeWidth={hi('membrane') || 2.5} />
          <rect id="cytoplasm" x="262" y="132" width="278" height="252" rx="22" fill="none" stroke={hiStroke('cytoplasm', 'none')} strokeWidth={hi('cytoplasm') || 0} />
          {/* Large Central Vacuole */}
          <path id="vacuole" d="M 278 214 Q 320 198 378 210 Q 416 236 410 318 Q 396 368 332 364 Q 272 358 272 288 Z" fill="#bce3f7" stroke={hiStroke('vacuole', '#4d90bd')} strokeWidth={hi('vacuole') || 2.2} />
          <text x="342" y="294" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1e4e6e">Cell Sap</text>
          {/* Chloroplasts */}
          <g id="chloroplast">
            <ellipse cx="474" cy="152" rx="30" ry="13" fill="#3a9147" stroke={hiStroke('chloroplast', '#1e5c27')} strokeWidth={hi('chloroplast') || 1.8} />
            <ellipse cx="332" cy="156" rx="26" ry="11" fill="#3a9147" stroke="#1e5c27" strokeWidth="1.5" />
            <line x1="454" y1="152" x2="494" y2="152" stroke="#9be09f" strokeWidth="2.5" strokeDasharray="5 3" />
          </g>
          {/* Nucleus */}
          <circle id="nucleus" cx="468" cy="258" r="42" fill="#b48fd9" stroke={hiStroke('nucleus', '#694091')} strokeWidth={hi('nucleus') || 2.5} />
          <circle cx="474" cy="252" r="14" fill="#694091" />
          {/* Golgi Apparatus */}
          <g id="golgi" stroke={hiStroke('golgi', '#c46c1f')} strokeWidth={hi('golgi') || 3} fill="none" strokeLinecap="round">
            <path d="M 468 320 Q 500 312 526 322" />
            <path d="M 464 330 Q 500 322 530 332" />
            <path d="M 472 340 Q 500 332 522 342" />
          </g>
          {/* Mitochondria */}
          <g id="mito">
            <ellipse cx="426" cy="368" rx="26" ry="12" fill="#e67a5a" stroke={hiStroke('mito', '#9e3e22')} strokeWidth={hi('mito') || 1.8} />
            <path d="M 408 368 Q 416 360 422 368 T 436 368 T 444 368" fill="none" stroke="#fff3e0" strokeWidth="1.6" />
          </g>
        </g>
      );

    case 'animal_cell':
      return (
        <g filter="url(#td-soft-shadow)">
          {/* Flexible Plasma Membrane */}
          <path id="mem" d="M 278 176 Q 318 112 406 116 Q 508 118 542 198 Q 566 286 520 364 Q 456 420 362 408 Q 262 396 248 308 Q 242 232 278 176 Z" fill="#fcecd5" stroke={hiStroke('mem', '#b37544')} strokeWidth={hi('mem') || 3.5} />
          <ellipse id="cyto" cx="400" cy="264" rx="124" ry="118" fill="none" stroke={hiStroke('cyto', 'none')} strokeWidth={hi('cyto') || 0} />
          {/* Rough ER */}
          <g id="er" fill="none" stroke={hiStroke('er', '#4e79a7')} strokeWidth={hi('er') || 3.2} strokeLinecap="round">
            <path d="M 358 214 Q 320 226 324 256 Q 326 286 364 294" />
            <path d="M 342 204 Q 302 222 308 260 Q 314 298 354 308" />
          </g>
          {/* Nucleus */}
          <circle id="nuc" cx="412" cy="236" r="46" fill="#a78bfa" stroke={hiStroke('nuc', '#5b21b6')} strokeWidth={hi('nuc') || 2.6} />
          <circle cx="420" cy="228" r="15" fill="#5b21b6" />
          {/* Centrioles */}
          <g id="cent" fill="#d97706" stroke={hiStroke('cent', '#78350f')} strokeWidth={hi('cent') || 1.2}>
            <rect x="466" y="168" width="18" height="7" rx="2" transform="rotate(-18 475 171)" />
            <rect x="470" y="182" width="18" height="7" rx="2" transform="rotate(62 479 185)" />
          </g>
          {/* Golgi Apparatus */}
          <g id="golgi" stroke={hiStroke('golgi', '#c2410c')} strokeWidth={hi('golgi') || 3.2} fill="none" strokeLinecap="round">
            <path d="M 464 274 Q 492 266 516 278" />
            <path d="M 458 286 Q 492 278 522 290" />
            <path d="M 466 298 Q 492 290 512 300" />
          </g>
          {/* Lysosome */}
          <circle id="lyso" cx="316" cy="332" r="16" fill="#f472b6" stroke={hiStroke('lyso', '#9d174d')} strokeWidth={hi('lyso') || 2} />
          <circle cx="312" cy="328" r="3" fill="#fff" opacity="0.7" />
          {/* Mitochondria */}
          <g id="mito">
            <ellipse cx="464" cy="356" rx="30" ry="14" fill="#ea580c" stroke={hiStroke('mito', '#7c2d12')} strokeWidth={hi('mito') || 1.8} transform="rotate(-12 464 356)" />
            <path d="M 444 360 Q 454 350 462 358 T 482 352" fill="none" stroke="#fff7ed" strokeWidth="1.6" />
          </g>
          <ellipse cx="378" cy="364" rx="22" ry="10" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.4" transform="rotate(14 378 364)" />
        </g>
      );

    case 'digestive_system':
      return (
        <g>
          {/* Subtle torso silhouette */}
          <path d="M 358 66 Q 400 50 442 66 Q 452 108 438 134 L 486 168 L 492 436 Q 400 458 308 436 L 314 168 L 362 134 Q 348 108 358 66 Z" fill="#f5e6d8" stroke="#cbd5e1" strokeWidth="1.6" />
          {/* Mouth / Oral Cavity */}
          <path id="mouth" d="M 378 96 Q 400 84 420 96 Q 406 110 384 106 Z" fill="#f29a9a" stroke={hiStroke('mouth', '#991b1b')} strokeWidth={hi('mouth') || 1.8} />
          {/* Oesophagus */}
          <path id="esoph" d="M 396 106 L 396 208" stroke={hiStroke('esoph', '#d97777')} strokeWidth={hi('esoph') || 12} strokeLinecap="round" fill="none" />
          {/* Liver */}
          <path id="liver" d="M 332 212 Q 374 196 410 218 Q 382 248 336 248 Q 326 232 332 212 Z" fill="#8f3434" stroke={hiStroke('liver', '#541b1b')} strokeWidth={hi('liver') || 2} />
          <ellipse cx="362" cy="252" rx="9" ry="6" fill="#4f9d5a" stroke="#1e5c27" strokeWidth="1.2" />
          {/* Stomach */}
          <path id="stomach" d="M 396 208 Q 446 196 458 232 Q 464 268 424 274 Q 392 276 388 248 Q 418 246 420 226 Z" fill="#e58c73" stroke={hiStroke('stomach', '#9a3412')} strokeWidth={hi('stomach') || 2.2} />
          {/* Pancreas */}
          <path id="pancreas" d="M 398 278 Q 436 266 462 280 Q 438 294 398 286 Z" fill="#e8c868" stroke={hiStroke('pancreas', '#a16207')} strokeWidth={hi('pancreas') || 1.8} />
          {/* Large Intestine */}
          <path id="large" d="M 338 394 L 336 314 Q 336 296 356 296 L 446 296 Q 466 296 466 318 L 466 386 Q 466 402 444 402 L 402 402" fill="none" stroke={hiStroke('large', '#c07f59')} strokeWidth={hi('large') || 20} strokeLinecap="round" strokeLinejoin="round" />
          {/* Small Intestine */}
          <path id="small" d="M 366 318 Q 402 308 436 322 Q 440 338 370 342 Q 360 356 432 358 Q 438 374 374 376 Q 368 386 426 386" fill="none" stroke={hiStroke('small', '#e8a98a')} strokeWidth={hi('small') || 11} strokeLinecap="round" />
          {/* Rectum */}
          <line id="rectum" x1="400" y1="402" x2="400" y2="444" stroke={hiStroke('rectum', '#b56c45')} strokeWidth={hi('rectum') || 15} strokeLinecap="round" />
        </g>
      );

    case 'nephron':
      return (
        <g>
          {/* Cortex / Medulla subtle divider */}
          <rect x="218" y="84" width="364" height="168" rx="12" fill="#fceee5" opacity="0.7" />
          <rect x="218" y="252" width="364" height="202" rx="12" fill="#f3d8cf" opacity="0.65" />
          <text x="568" y="104" textAnchor="end" fontSize="9.5" fontWeight="700" fill="#9a3412">CORTEX</text>
          <text x="568" y="440" textAnchor="end" fontSize="9.5" fontWeight="700" fill="#641c32">MEDULLA</text>
          {/* Renal Arteriole */}
          <path id="art" d="M 244 114 L 278 114 L 284 156" fill="none" stroke={hiStroke('art', '#dc2626')} strokeWidth={hi('art') || 6} strokeLinecap="round" />
          {/* Glomerulus */}
          <circle id="glom" cx="298" cy="162" r="20" fill="#ef4444" stroke={hiStroke('glom', '#991b1b')} strokeWidth={hi('glom') || 2.5} opacity="0.88" />
          {/* Bowman's Capsule */}
          <path id="bowman" d="M 328 190 A 36 36 0 1 1 328 134" fill="none" stroke={hiStroke('bowman', '#d97706')} strokeWidth={hi('bowman') || 6} strokeLinecap="round" />
          {/* PCT → Loop of Henle → DCT */}
          <path id="pct" d="M 328 188 Q 352 162 366 196 Q 382 228 386 254" fill="none" stroke={hiStroke('pct', '#e09132')} strokeWidth={hi('pct') || 9} strokeLinecap="round" />
          <path id="loop" d="M 386 254 L 386 386 Q 386 416 408 416 Q 430 416 430 386 L 430 254" fill="none" stroke={hiStroke('loop', '#ca8a04')} strokeWidth={hi('loop') || 8} strokeLinecap="round" />
          <path id="dct" d="M 430 254 Q 442 216 462 192 Q 486 168 504 202 L 528 202" fill="none" stroke={hiStroke('dct', '#d97706')} strokeWidth={hi('dct') || 9} strokeLinecap="round" />
          {/* Collecting Duct */}
          <line id="duct" x1="528" y1="142" x2="528" y2="432" stroke={hiStroke('duct', '#b45309')} strokeWidth={hi('duct') || 14} strokeLinecap="round" />
          <line x1="510" y1="296" x2="528" y2="296" stroke="#b45309" strokeWidth="7" strokeLinecap="round" />
          <line x1="510" y1="364" x2="528" y2="364" stroke="#b45309" strokeWidth="7" strokeLinecap="round" />
        </g>
      );

    case 'water_cycle':
      return (
        <g>
          {/* Sky */}
          <rect x="218" y="72" width="364" height="270" rx="14" fill="url(#td-sky-grad)" />
          {/* Sun */}
          <circle id="sun" cx="264" cy="118" r="24" fill="#facc15" stroke={hiStroke('sun', '#ca8a04')} strokeWidth={hi('sun') || 2} />
          {/* Cloud */}
          <g id="cond">
            <path d="M 358 156 Q 350 128 380 122 Q 402 98 438 118 Q 470 112 480 138 Q 498 156 466 166 L 368 166 Q 352 164 358 156 Z" fill="#cbd5e1" stroke={hiStroke('cond', '#64748b')} strokeWidth={hi('cond') || 2} />
          </g>
          {/* Rain streaks */}
          <g id="precip" stroke={hiStroke('precip', '#2563eb')} strokeWidth={hi('precip') || 2.5} strokeLinecap="round">
            <line x1="490" y1="176" x2="482" y2="206" />
            <line x1="514" y1="176" x2="506" y2="206" />
            <line x1="538" y1="176" x2="530" y2="206" />
            <line x1="502" y1="214" x2="494" y2="244" />
            <line x1="526" y1="214" x2="518" y2="244" />
          </g>
          {/* Ocean & Land */}
          <rect x="218" y="340" width="176" height="106" fill="#2b7cb3" />
          <path d="M 378 342 L 456 266 L 516 218 L 582 260 L 582 446 L 378 446 Z" fill="#8b6b49" />
          <path d="M 378 342 L 456 266 L 516 218 L 582 260 L 582 292 L 460 326 L 392 342 Z" fill="#4f9142" />
          {/* Tree for transpiration */}
          <g id="transp">
            <rect x="462" y="294" width="6" height="16" fill="#5c3a21" />
            <circle cx="465" cy="284" r="14" fill="#2e7d32" stroke={hiStroke('transp', '#1b5e20')} strokeWidth={hi('transp') || 1.5} />
            <path d="M 465 266 L 465 212" stroke="#0ea5e9" strokeWidth="2.4" strokeDasharray="4 3" markerEnd="url(#td-arrow-blue)" />
          </g>
          {/* Evaporation arrows */}
          <g id="evap" stroke={hiStroke('evap', '#0284c7')} strokeWidth={hi('evap') || 2.6} fill="none">
            <path d="M 278 332 Q 266 292 284 252 Q 294 222 332 184" markerEnd="url(#td-arrow-blue)" />
            <path d="M 318 332 Q 306 292 324 252 Q 332 232 356 198" markerEnd="url(#td-arrow-blue)" />
          </g>
          {/* Runoff */}
          <path id="runoff" d="M 498 258 Q 466 296 440 318 Q 412 338 386 348" fill="none" stroke={hiStroke('runoff', '#38bdf8')} strokeWidth={hi('runoff') || 5} strokeLinecap="round" />
          {/* Groundwater */}
          <path id="ground" d="M 426 396 Q 486 410 572 400 L 572 440 L 394 440 Z" fill="#1d4ed8" opacity="0.65" stroke={hiStroke('ground', '#93c5fd')} strokeWidth={hi('ground') || 1.5} />
          <path d="M 526 364 L 516 392" stroke="#60a5fa" strokeWidth="2.4" markerEnd="url(#td-arrow-blue)" />
        </g>
      );

    case 'ray_convex_lens': {
      // Exact thin-lens equation: 1/v - 1/(-u) = 1/f with f = 60, O = (400, 266)
      const f = 60;
      const O_X = 400;
      const AXIS_Y = 266;
      const u = Math.max(24, Math.min(180, lensObjectU));
      const objX = O_X - u;
      const objH = u < 55 ? 46 : u < 90 ? 58 : 74;
      const objTopY = AXIS_Y - objH;
      const atFocus = Math.abs(u - f) <= 2.5;
      const vRaw = atFocus ? 9999 : (f * u) / (u - f);
      const isVirtual = !atFocus && vRaw < 0;
      const rawImgX = O_X + vRaw;
      const rawImgH = atFocus ? objH : (objH * vRaw) / u; // positive = inverted below axis, negative = upright above axis
      const imgVisible = !atFocus && rawImgX >= 202 && rawImgX <= 596 && Math.abs(rawImgH) <= 185;
      const imgX = Math.max(205, Math.min(592, rawImgX));
      const imgTipY = Math.max(82, Math.min(450, AXIS_Y + rawImgH));

      // Exact parametric ray clipping so refracted rays stay collinear through F2, O, and A'
      const clipRay = (x1: number, y1: number, dx: number, dy: number, minX: number, maxX: number, minY: number, maxY: number) => {
        let tMax = Infinity;
        if (dx > 1e-6) tMax = Math.min(tMax, (maxX - x1) / dx);
        else if (dx < -1e-6) tMax = Math.min(tMax, (minX - x1) / dx);
        if (dy > 1e-6) tMax = Math.min(tMax, (maxY - y1) / dy);
        else if (dy < -1e-6) tMax = Math.min(tMax, (minY - y1) / dy);
        const t = Number.isFinite(tMax) && tMax > 0 ? tMax : 0;
        return { x: x1 + dx * t, y: y1 + dy * t };
      };

      // Ray 1 right side: starts at (400, objTopY), passes through F2(460, AXIS_Y)
      const slope1 = (AXIS_Y - objTopY) / f;
      const ray1ClampedEnd = clipRay(O_X, objTopY, 1, slope1, 206, 576, 72, 452);

      // Ray 2 through O(400, 266)
      const slope2 = (AXIS_Y - objTopY) / u;
      const ray2ClampedEnd = clipRay(O_X, AXIS_Y, 1, slope2, 206, 576, 72, 452);

      // Virtual back-projection endpoint if u < f
      const backX = Math.max(206, rawImgX);
      const backY1 = objTopY + slope1 * (backX - O_X);
      const backY2 = AXIS_Y + slope2 * (backX - O_X);

      return (
        <g>
          {/* Principal axis */}
          <line id="axis" x1="204" y1={AXIS_Y} x2="594" y2={AXIS_Y} stroke={hiStroke('axis', '#475569')} strokeWidth={hi('axis') || 1.8} />
          {/* Convex Lens */}
          <path id="lens" d="M 400 132 Q 434 266 400 400 Q 366 266 400 132 Z" fill="url(#td-cornea-grad)" stroke={hiStroke('lens', '#1e40af')} strokeWidth={hi('lens') || 2.5} />
          <line x1="400" y1="126" x2="400" y2="406" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1" />
          {/* Focal markers */}
          <g fontSize="10" fontWeight="700" fill="#202b43" textAnchor="middle">
            <circle cx="280" cy={AXIS_Y} r="3" fill="#202b43" />
            <text x="280" y="284">2F₁</text>
            <circle id="f1" cx="340" cy={AXIS_Y} r="3.5" fill="#641c32" stroke={hiStroke('f1', 'none')} strokeWidth={hi('f1') || 0} />
            <text x="340" y="284">F₁</text>
            <circle id="f2" cx="400" cy={AXIS_Y} r="4" fill="#1e40af" stroke={hiStroke('f2', '#fff')} strokeWidth={hi('f2') || 1.2} />
            <text x="410" y="284">O</text>
            <circle cx="460" cy={AXIS_Y} r="3.5" fill="#641c32" />
            <text x="460" y="284">F₂</text>
            <circle cx="520" cy={AXIS_Y} r="3" fill="#202b43" />
            <text x="520" y="284">2F₂</text>
          </g>
          {/* Virtual back-projection dashed rays (when u < f) */}
          {isVirtual && (
            <g strokeDasharray="4 3" strokeWidth="1.6" opacity="0.85">
              <line x1={O_X} y1={objTopY} x2={backX} y2={Math.max(82, backY1)} stroke="#dc2626" />
              <line x1={O_X} y1={AXIS_Y} x2={backX} y2={Math.max(82, backY2)} stroke="#d97706" />
            </g>
          )}
          {/* Object AB */}
          <line id="obj" x1={objX} y1={AXIS_Y} x2={objX} y2={objTopY} stroke={hiStroke('obj', '#0f766e')} strokeWidth={hi('obj') || 4} markerEnd="url(#td-arrow-dark)" />
          <text x={objX} y={objTopY - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f766e">A</text>
          <text x={objX - 10} y={AXIS_Y + 14} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f766e">B</text>
          {/* Ray 1: Parallel to axis then strictly through F₂(460,266) */}
          <polyline
            id="ray1"
            points={`${objX},${objTopY} ${O_X},${objTopY} ${ray1ClampedEnd.x.toFixed(1)},${ray1ClampedEnd.y.toFixed(1)}`}
            fill="none"
            stroke={hiStroke('ray1', '#dc2626')}
            strokeWidth={hi('ray1') || 2.3}
          />
          {/* Ray 2: Straight through optical centre O(400,266) */}
          <line x1={objX} y1={objTopY} x2={ray2ClampedEnd.x.toFixed(1)} y2={ray2ClampedEnd.y.toFixed(1)} stroke="#d97706" strokeWidth="2.3" />
          {/* Image A′B′ */}
          {atFocus ? (
            <text x="536" y="346" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#641c32">
              Parallel rays → ∞
            </text>
          ) : imgVisible ? (
            <g>
              <line
                id="img"
                x1={imgX}
                y1={AXIS_Y}
                x2={imgX}
                y2={imgTipY}
                stroke={hiStroke('img', isVirtual ? '#7c3aed' : '#641c32')}
                strokeWidth={hi('img') || 4}
                strokeDasharray={isVirtual ? '6 3' : undefined}
                markerEnd="url(#td-arrow-dark)"
              />
              <text
                x={imgX}
                y={isVirtual ? imgTipY - 10 : imgTipY + 15}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill={isVirtual ? '#7c3aed' : '#641c32'}
              >
                A′
              </text>
              <text
                x={imgX}
                y={isVirtual ? AXIS_Y + 15 : AXIS_Y - 8}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill={isVirtual ? '#7c3aed' : '#641c32'}
              >
                B′
              </text>
            </g>
          ) : (
            <text x={isVirtual ? 236 : 548} y="150" textAnchor="middle" fontSize="10" fontWeight="700" fill="#641c32">
              Image off-frame (|v|={Math.abs(Math.round(vRaw))})
            </text>
          )}
        </g>
      );
    }

    case 'ray_concave_mirror': {
      const POLE_X = 460;
      const AXIS_Y = 266;
      const f = 60;
      const u = Math.max(24, Math.min(180, mirrorObjectU));
      const hObj = 46;
      const objX = POLE_X - u;
      const objTopY = AXIS_Y - hObj;
      const atF = Math.abs(u - f) <= 2.5;
      const vRaw = atF ? null : (f * u) / (u - f);
      // vRaw > 0 => real image in front of mirror (left of pole)
      const isVirtual = vRaw !== null && vRaw < 0;
      const imgX = vRaw !== null ? POLE_X - vRaw : POLE_X - 240;
      const hImg = vRaw !== null ? (-vRaw / u) * hObj : 0;
      const imgTipY = AXIS_Y - hImg;
      const imgInFrame = vRaw !== null && imgX >= 216 && imgX <= 574 && Math.abs(hImg) <= 132;
      const clipMirrorRay = (x1: number, y1: number, dx: number, dy: number) => {
        let tMax = Infinity;
        if (dx > 1e-6) tMax = Math.min(tMax, (574 - x1) / dx);
        else if (dx < -1e-6) tMax = Math.min(tMax, (224 - x1) / dx);
        if (dy > 1e-6) tMax = Math.min(tMax, (450 - y1) / dy);
        else if (dy < -1e-6) tMax = Math.min(tMax, (72 - y1) / dy);
        const t = Number.isFinite(tMax) && tMax > 0 ? tMax : 0;
        return { x: x1 + dx * t, y: y1 + dy * t };
      };
      const slopeF = hObj / f;
      const ref1End = clipMirrorRay(POLE_X, objTopY, -1, slopeF);
      const slopeP = hObj / u;
      const ref2End = clipMirrorRay(POLE_X, AXIS_Y, -1, slopeP);

      return (
        <g>
          {/* Principal Axis */}
          <line id="axis_m" x1="216" y1={AXIS_Y} x2="578" y2={AXIS_Y} stroke={hiStroke('axis_m', '#475569')} strokeWidth={hi('axis_m') || 1.6} strokeDasharray="6 4" />
          {/* Concave Mirror Curve + Silvered Back Hatch */}
          <path id="mirror" d={`M444 ${AXIS_Y - 102} Q476 ${AXIS_Y} 444 ${AXIS_Y + 102}`} fill="none" stroke={hiStroke('mirror', '#2563eb')} strokeWidth={hi('mirror') || 4} strokeLinecap="round" />
          <g stroke="#64748b" strokeWidth="1.2">
            {[-84, -64, -44, -24, -4, 16, 36, 56, 76].map((dy) => {
              const t = (dy + 102) / 204;
              const mx = (1 - t) * (1 - t) * 444 + 2 * (1 - t) * t * 476 + t * t * 444;
              const my = AXIS_Y + dy;
              return <line key={dy} x1={mx + 2} y1={my} x2={mx + 10} y2={my - 7} />;
            })}
          </g>
          {/* Key Points C, F, P */}
          <g id="cf_m" fill="#641c32" fontSize="10" fontWeight="700" textAnchor="middle">
            <circle cx={POLE_X - 2 * f} cy={AXIS_Y} r="3.4" />
            <text x={POLE_X - 2 * f} y={AXIS_Y + 16}>C</text>
            <circle cx={POLE_X - f} cy={AXIS_Y} r="3.4" />
            <text x={POLE_X - f} y={AXIS_Y + 16}>F</text>
          </g>
          <g id="pole" fill="#202b43" fontSize="10" fontWeight="700" textAnchor="middle">
            <circle cx={POLE_X} cy={AXIS_Y} r="3.6" />
            <text x={POLE_X + 12} y={AXIS_Y + 15}>P</text>
          </g>
          {/* Object Arrow AB */}
          <g id="obj_m">
            <line x1={objX} y1={AXIS_Y} x2={objX} y2={objTopY} stroke={hiStroke('obj_m', '#202b43')} strokeWidth={hi('obj_m') || 3.4} markerEnd="url(#td-arrow-dark)" />
            <text x={objX} y={objTopY - 8} textAnchor="middle" fontSize="10" fontWeight="700" fill="#202b43">A</text>
            <text x={objX} y={AXIS_Y + 15} textAnchor="middle" fontSize="10" fontWeight="700" fill="#202b43">B</text>
          </g>
          {/* Incident & Reflected Ray 1: Parallel -> through F */}
          <line x1={objX} y1={objTopY} x2={POLE_X} y2={objTopY} stroke="#c84242" strokeWidth="2.1" />
          <line x1={POLE_X} y1={objTopY} x2={ref1End.x} y2={ref1End.y} stroke="#c84242" strokeWidth="2.1" />
          {/* Incident & Reflected Ray 2: To Pole P -> equal angle */}
          <line x1={objX} y1={objTopY} x2={POLE_X} y2={AXIS_Y} stroke="#0f766e" strokeWidth="2" />
          <line x1={POLE_X} y1={AXIS_Y} x2={ref2End.x} y2={ref2End.y} stroke="#0f766e" strokeWidth="2" />
          {/* Virtual back-projections behind mirror when u < f */}
          {isVirtual && vRaw !== null && imgInFrame && (
            <g strokeDasharray="4 4" strokeWidth="1.5" opacity="0.82">
              <line x1={POLE_X} y1={objTopY} x2={imgX} y2={imgTipY} stroke="#c84242" />
              <line x1={POLE_X} y1={AXIS_Y} x2={imgX} y2={imgTipY} stroke="#0f766e" />
            </g>
          )}
          {/* Image Arrow A'B' */}
          {atF ? (
            <text x="275" y="136" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#641c32">
              Parallel reflected rays → Image at ∞
            </text>
          ) : imgInFrame && vRaw !== null ? (
            <g id="img_m">
              <line
                x1={imgX}
                y1={AXIS_Y}
                x2={imgX}
                y2={imgTipY}
                stroke={hiStroke('img_m', isVirtual ? '#7c3aed' : '#641c32')}
                strokeWidth={hi('img_m') || 3}
                strokeDasharray={isVirtual ? '4 3' : undefined}
                markerEnd="url(#td-arrow-dark)"
              />
              <text x={imgX} y={isVirtual ? imgTipY - 8 : imgTipY + 13} textAnchor="middle" fontSize="10" fontWeight="700" fill={isVirtual ? '#7c3aed' : '#641c32'}>A′</text>
              <text x={imgX} y={isVirtual ? AXIS_Y + 15 : AXIS_Y - 8} textAnchor="middle" fontSize="10" fontWeight="700" fill={isVirtual ? '#7c3aed' : '#641c32'}>B′</text>
            </g>
          ) : (
            <text x={isVirtual ? 525 : 275} y="144" textAnchor="middle" fontSize="10" fontWeight="700" fill="#641c32">
              Image off-frame (|v|={Math.abs(Math.round(vRaw || 0))})
            </text>
          )}
        </g>
      );
    }

    case 'ray_snells_law': {
      const CX = 400;
      const CY = 256;
      const LEN = 152;
      const rad1 = (snellTheta1 * Math.PI) / 180;
      const sin2 = (snellN1 / snellN2) * Math.sin(rad1);
      const isTir = sin2 > 1;
      const rad2 = isTir ? rad1 : Math.asin(Math.max(-1, Math.min(1, sin2)));
      const deg2 = (rad2 * 180) / Math.PI;
      const ix = CX - LEN * Math.sin(rad1);
      const iy = CY - LEN * Math.cos(rad1);
      const ox = CX + LEN * Math.sin(rad2);
      const oy = isTir ? CY - LEN * Math.cos(rad2) : CY + LEN * Math.cos(rad2);

      return (
        <g>
          {/* Upper Medium 1 */}
          <rect id="med1_s" x="220" y="92" width="360" height={CY - 92} rx="8" fill={snellN1 > 1.05 ? '#dbeafe' : '#f8fafc'} stroke={hiStroke('med1_s', 'none')} strokeWidth={hi('med1_s') || 0} />
          {/* Lower Medium 2 */}
          <rect id="med2_s" x="220" y={CY} width="360" height="176" rx="8" fill={snellN2 > 1.05 ? '#bfdbfe' : '#f8fafc'} stroke={hiStroke('med2_s', 'none')} strokeWidth={hi('med2_s') || 0} />
          {/* Interface Boundary */}
          <line id="bnd_s" x1="216" y1={CY} x2="584" y2={CY} stroke={hiStroke('bnd_s', '#202b43')} strokeWidth={hi('bnd_s') || 2.4} />
          {/* Normal Line */}
          <line id="normal_s" x1={CX} y1="86" x2={CX} y2="438" stroke={hiStroke('normal_s', '#64748b')} strokeWidth={hi('normal_s') || 1.6} strokeDasharray="5 4" />
          <text x={CX + 6} y="106" fontSize="9.5" fontWeight="700" fill="#475569">Normal (N)</text>
          {/* Medium Index Badges */}
          <text x="234" y="114" fontSize="10.5" fontWeight="700" fill="#1e3a5f">n₁ = {snellN1.toFixed(2)}</text>
          <text x="234" y="420" fontSize="10.5" fontWeight="700" fill="#1e3a5f">n₂ = {snellN2.toFixed(2)}</text>
          {/* Incident Ray */}
          <line id="inc_s" x1={ix} y1={iy} x2={CX} y2={CY} stroke={hiStroke('inc_s', '#c84242')} strokeWidth={hi('inc_s') || 3} markerEnd="url(#td-arrow-dark)" />
          {/* Angle Arcs */}
          <path d={`M ${CX} ${CY - 42} A 42 42 0 0 0 ${CX - 42 * Math.sin(rad1)} ${CY - 42 * Math.cos(rad1)}`} fill="none" stroke="#c84242" strokeWidth="1.6" />
          <text x={CX - 28} y={CY - 48} fontSize="10" fontWeight="700" fill="#c84242" textAnchor="end">θ₁={Math.round(snellTheta1)}°</text>
          {/* Refracted or Total Internal Reflection Ray */}
          <line id="ref_s" x1={CX} y1={CY} x2={ox} y2={oy} stroke={hiStroke('ref_s', isTir ? '#7c3aed' : '#0f766e')} strokeWidth={hi('ref_s') || 3} markerEnd="url(#td-arrow-dark)" />
          {isTir ? (
            <>
              <path d={`M ${CX} ${CY - 42} A 42 42 0 0 1 ${CX + 42 * Math.sin(rad2)} ${CY - 42 * Math.cos(rad2)}`} fill="none" stroke="#7c3aed" strokeWidth="1.6" />
              <text x={CX + 26} y={CY - 48} fontSize="10" fontWeight="700" fill="#7c3aed">TIR θ={Math.round(snellTheta1)}°</text>
              <text x={CX} y={CY + 44} textAnchor="middle" fontSize="11" fontWeight="700" fill="#641c32">
                Total Internal Reflection (θ₁ &gt; θc)
              </text>
            </>
          ) : (
            <>
              <path d={`M ${CX} ${CY + 42} A 42 42 0 0 0 ${CX + 42 * Math.sin(rad2)} ${CY + 42 * Math.cos(rad2)}`} fill="none" stroke="#0f766e" strokeWidth="1.6" />
              <text x={CX + 26} y={CY + 58} fontSize="10" fontWeight="700" fill="#0f766e">θ₂={deg2.toFixed(1)}°</text>
            </>
          )}
          <circle cx={CX} cy={CY} r="4.2" fill="#202b43" />
        </g>
      );
    }

    case 'ohms_law_circuit': {
      const currentA = ohmVoltage / Math.max(0.5, ohmResistance);
      const glow = Math.max(0.08, Math.min(1, currentA / 4));
      return (
        <g>
          {/* Main rectangular copper wire loop */}
          <rect x="274" y="168" width="252" height="190" rx="8" fill="none" stroke="#334155" strokeWidth="3.2" />
          {/* Current direction arrow markers */}
          <polygon points="348,162 360,168 348,174" fill="#c84242" />
          <polygon points="520,214 526,226 532,214" fill="#c84242" />
          <polygon points="452,352 440,358 452,364" fill="#c84242" />
          <text x="348" y="152" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#c84242">I = {currentA.toFixed(2)} A</text>

          {/* DC Battery on left vertical arm */}
          <g id="battery">
            <rect x="256" y="238" width="36" height="52" fill="#fdfaf3" stroke={hiStroke('battery', 'none')} strokeWidth={hi('battery') || 0} />
            <line x1="258" y1="248" x2="290" y2="248" stroke="#202b43" strokeWidth="4" />
            <line x1="265" y1="260" x2="283" y2="260" stroke="#202b43" strokeWidth="2.5" />
            <line x1="258" y1="272" x2="290" y2="272" stroke="#202b43" strokeWidth="4" />
            <line x1="265" y1="284" x2="283" y2="284" stroke="#202b43" strokeWidth="2.5" />
            <text x="248" y="250" textAnchor="end" fontSize="11" fontWeight="700" fill="#c84242">+</text>
            <text x="248" y="286" textAnchor="end" fontSize="11" fontWeight="700" fill="#2563eb">−</text>
            <text x="242" y="268" textAnchor="end" fontSize="10" fontWeight="700" fill="#202b43">{ohmVoltage} V</text>
          </g>

          {/* Ammeter in series on top arm */}
          <g id="ammeter">
            <circle cx="400" cy="168" r="24" fill="#fffdf9" stroke={hiStroke('ammeter', '#0f766e')} strokeWidth={hi('ammeter') || 2.8} />
            <text x="400" y="166" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f766e">A</text>
            <text x="400" y="180" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#202b43">{currentA.toFixed(1)}A</text>
          </g>

          {/* Resistor + glow bulb indicator on right arm */}
          <g id="resistor">
            <circle cx="526" cy="264" r={18 + glow * 26} fill="#facc15" opacity={glow * 0.42} />
            <rect x="514" y="226" width="24" height="76" fill="#fdfaf3" stroke={hiStroke('resistor', 'none')} strokeWidth={hi('resistor') || 0} />
            <polyline
              points="526,226 516,236 536,248 516,260 536,272 516,284 536,294 526,302"
              fill="none"
              stroke={glow > 0.65 ? '#b45309' : '#641c32'}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <text x="548" y="228" fontSize="10" fontWeight="700" fill="#202b43">{ohmResistance} Ω</text>
            <text x="548" y="242" fontSize="9" fontWeight="600" fill="#b45309">{(ohmVoltage * currentA).toFixed(1)} W</text>
          </g>

          {/* Closed Key / Switch on bottom arm */}
          <g id="switch">
            <rect x="330" y="346" width="38" height="24" fill="#fdfaf3" stroke={hiStroke('switch', 'none')} strokeWidth={hi('switch') || 0} />
            <circle cx="334" cy="358" r="3.4" fill="#202b43" />
            <circle cx="364" cy="358" r="3.4" fill="#202b43" />
            <line x1="334" y1="358" x2="364" y2="358" stroke="#0f766e" strokeWidth="3" />
            <text x="349" y="382" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#0f766e">Switch Closed</text>
          </g>

          {/* Parallel Voltmeter cleanly across resistor inside loop (zero wire crossings) */}
          <g id="voltmeter">
            <polyline points="526,204 460,204 460,324 526,324" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="4 3" />
            <circle cx="526" cy="204" r="3.2" fill="#2563eb" />
            <circle cx="526" cy="324" r="3.2" fill="#2563eb" />
            <circle cx="460" cy="264" r="21" fill="#fffdf9" stroke={hiStroke('voltmeter', '#2563eb')} strokeWidth={hi('voltmeter') || 2.5} />
            <text x="460" y="262" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#2563eb">V</text>
            <text x="460" y="275" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#202b43">{ohmVoltage}V</text>
          </g>
        </g>
      );
    }

    case 'ac_generator':
      return (
        <g filter="url(#td-soft-shadow)">
          {/* Magnetic Field Lines */}
          <g stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="4 4">
            <line x1="292" y1="176" x2="508" y2="176" />
            <line x1="292" y1="214" x2="508" y2="214" />
            <line x1="292" y1="252" x2="508" y2="252" />
          </g>
          {/* North Pole */}
          <rect id="npole" x="228" y="152" width="64" height="124" rx="8" fill="#c84242" stroke={hiStroke('npole', '#7f1d1d')} strokeWidth={hi('npole') || 2.2} />
          <text x="260" y="224" textAnchor="middle" fontSize="28" fontWeight="800" fill="#ffffff">N</text>
          {/* South Pole */}
          <rect id="spole" x="508" y="152" width="64" height="124" rx="8" fill="#396aa3" stroke={hiStroke('spole', '#1e3a8a')} strokeWidth={hi('spole') || 2.2} />
          <text x="540" y="224" textAnchor="middle" fontSize="28" fontWeight="800" fill="#ffffff">S</text>
          {/* Rotating Armature Coil */}
          <polygon id="coil" points="338,166 462,190 444,274 322,250" fill="#fef3c7" fillOpacity="0.4" stroke={hiStroke('coil', '#b45309')} strokeWidth={hi('coil') || 4} strokeLinejoin="round" />
          {/* Rotation arrow */}
          <path d="M 378 134 A 24 10 0 1 1 424 134" fill="none" stroke="#641c32" strokeWidth="2.2" markerEnd="url(#td-arrow-dark)" />
          <text x="400" y="122" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#641c32">Rotation</text>
          {/* Coil lead shafts to slip rings */}
          <line x1="376" y1="262" x2="376" y2="340" stroke="#b45309" strokeWidth="3.5" />
          <line x1="418" y1="268" x2="418" y2="368" stroke="#b45309" strokeWidth="3.5" />
          {/* Slip Rings */}
          <g id="rings" fill="none" stroke={hiStroke('rings', '#d4af61')} strokeWidth={hi('rings') || 5.5}>
            <ellipse cx="396" cy="342" rx="34" ry="9" />
            <ellipse cx="396" cy="370" rx="34" ry="9" />
          </g>
          {/* Carbon Brushes */}
          <rect id="brushes" x="348" y="335" width="14" height="16" rx="2" fill="#334155" stroke={hiStroke('brushes', '#0f172a')} strokeWidth={hi('brushes') || 1.5} />
          <rect x="430" y="362" width="14" height="16" rx="2" fill="#334155" stroke="#0f172a" strokeWidth="1.5" />
          {/* External Circuit & Load */}
          <polyline id="load" points="348,343 306,343 306,434 494,434 494,370 444,370" fill="none" stroke={hiStroke('load', '#202b43')} strokeWidth={hi('load') || 2.6} />
          <circle cx="400" cy="434" r="22" fill="#fffdf9" stroke="#641c32" strokeWidth="2.5" />
          <text x="400" y="438" textAnchor="middle" fontSize="13" fontWeight="800" fill="#641c32">G</text>
        </g>
      );
  }
}

function DeclarativeShape({
  shape,
  highlighted,
}: {
  shape: TextbookDiagramShape;
  highlighted: boolean;
}) {
  const stroke = highlighted ? '#d4af61' : shape.stroke || '#202b43';
  const strokeWidth = highlighted ? Math.max(3, (shape.strokeWidth ?? 1.8) + 1.5) : (shape.strokeWidth ?? 1.8);
  const fill = shape.fill || 'none';
  const opacity = shape.opacity ?? 1;
  const strokeDasharray = shape.dashed ? '5 4' : undefined;
  const markerEnd = shape.arrowEnd ? 'url(#td-arrow-dark)' : undefined;
  const markerStart = shape.arrowStart ? 'url(#td-arrow-dark)' : undefined;

  switch (shape.kind) {
    case 'rect':
      return (
        <rect
          x={shape.x}
          y={shape.y}
          width={shape.w}
          height={shape.h}
          rx={shape.rx}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          strokeDasharray={strokeDasharray}
        />
      );
    case 'circle':
      return (
        <circle
          cx={shape.cx}
          cy={shape.cy}
          r={shape.r}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          strokeDasharray={strokeDasharray}
        />
      );
    case 'ellipse':
      return (
        <ellipse
          cx={shape.cx}
          cy={shape.cy}
          rx={shape.rx}
          ry={shape.ry}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          strokeDasharray={strokeDasharray}
        />
      );
    case 'line':
      return (
        <line
          x1={shape.x1}
          y1={shape.y1}
          x2={shape.x2}
          y2={shape.y2}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          strokeDasharray={strokeDasharray}
          markerEnd={markerEnd}
          markerStart={markerStart}
        />
      );
    case 'path':
      return (
        <path
          d={shape.d}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          strokeDasharray={strokeDasharray}
          strokeLinecap="round"
          strokeLinejoin="round"
          markerEnd={markerEnd}
          markerStart={markerStart}
        />
      );
    case 'polygon':
      return (
        <polygon
          points={shape.points}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          strokeLinejoin="round"
        />
      );
    case 'polyline':
      return (
        <polyline
          points={shape.points}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          strokeDasharray={strokeDasharray}
          strokeLinecap="round"
          strokeLinejoin="round"
          markerEnd={markerEnd}
        />
      );
    case 'text':
      return (
        <text
          x={shape.x}
          y={shape.y}
          fontSize={shape.fontSize ?? 12}
          fontWeight="600"
          textAnchor={shape.align ?? 'middle'}
          fill={shape.fill && shape.fill !== 'none' ? shape.fill : stroke}
          opacity={opacity}
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
        >
          {shape.text}
        </text>
      );
  }
}

const DIAGRAM_SCORES_KEY = 'lumen_diagram_best_scores_v1';
const CUSTOM_DIAGRAMS_KEY = 'lumen_custom_diagrams_v1';
const MAX_SAVED_CUSTOM_DIAGRAMS = 15;

function loadDiagramBestScores(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(DIAGRAM_SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function loadLocalCustomDiagrams(): TextbookDiagramData[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_DIAGRAMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (d): d is TextbookDiagramData =>
          Boolean(d) &&
          typeof d === 'object' &&
          typeof (d as TextbookDiagramData).id === 'string' &&
          typeof (d as TextbookDiagramData).title === 'string' &&
          Array.isArray((d as TextbookDiagramData).shapes) &&
          Array.isArray((d as TextbookDiagramData).labels)
      )
      .slice(0, MAX_SAVED_CUSTOM_DIAGRAMS);
  } catch {
    return [];
  }
}

function persistLocalCustomDiagrams(items: TextbookDiagramData[]) {
  try {
    window.localStorage.setItem(
      CUSTOM_DIAGRAMS_KEY,
      JSON.stringify(items.slice(0, MAX_SAVED_CUSTOM_DIAGRAMS))
    );
  } catch {
    // ignore storage quota
  }
}

interface TextbookDiagramStudioProps {
  language: OutputLanguage;
  initialPassageTopic?: string;
  initialPassageDetails?: string;
  cloudSynced?: boolean;
  cloudScoresJson?: string | null;
  onCloudScoresSave?: (json: string) => void;
  cloudCustomDiagrams?: TextbookDiagramData[];
  onCloudCustomDiagramSave?: (diagram: TextbookDiagramData) => Promise<boolean> | void;
  onCloudCustomDiagramDelete?: (diagramId: string) => void;
  onNavigateView?: (view: AppView) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

export function TextbookDiagramStudio({
  language,
  initialPassageTopic = '',
  initialPassageDetails = '',
  cloudSynced = false,
  cloudScoresJson = null,
  onCloudScoresSave,
  cloudCustomDiagrams,
  onCloudCustomDiagramSave,
  onCloudCustomDiagramDelete,
  onNavigateView,
  onNotify,
}: TextbookDiagramStudioProps) {
  const [category, setCategory] = useState<'all' | Exclude<TextbookDiagramCategory, 'other'>>('all');
  const [selectedBuiltin, setSelectedBuiltin] = useState<BuiltinDiagramId>('heart');
  const [customDiagrams, setCustomDiagrams] = useState<TextbookDiagramData[]>(() =>
    loadLocalCustomDiagrams()
  );
  const [selectedCustomId, setSelectedCustomId] = useState<string | null>(null);
  const [viewingCustom, setViewingCustom] = useState(false);

  const customDiagram = useMemo(() => {
    if (customDiagrams.length === 0) return null;
    if (selectedCustomId) {
      return customDiagrams.find((d) => d.id === selectedCustomId) || customDiagrams[0];
    }
    return customDiagrams[0];
  }, [customDiagrams, selectedCustomId]);

  // Merge cloud custom diagrams into local library without dropping local-only diagrams
  useEffect(() => {
    if (!cloudSynced || !cloudCustomDiagrams || cloudCustomDiagrams.length === 0) return;
    setCustomDiagrams((prev) => {
      const map = new Map<string, TextbookDiagramData>();
      prev.forEach((d) => map.set(d.id, d));
      let changed = false;
      cloudCustomDiagrams.forEach((cd) => {
        const existing = map.get(cd.id);
        if (!existing || (cd.createdAt || '') > (existing.createdAt || '')) {
          map.set(cd.id, cd);
          changed = true;
        }
      });
      if (!changed) return prev;
      const merged = Array.from(map.values())
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, MAX_SAVED_CUSTOM_DIAGRAMS);
      persistLocalCustomDiagrams(merged);
      return merged;
    });
  }, [cloudSynced, cloudCustomDiagrams]);

  const handleDeleteCustomDiagram = (diagram: TextbookDiagramData) => {
    const remaining = customDiagrams.filter((d) => d.id !== diagram.id);
    setCustomDiagrams(remaining);
    persistLocalCustomDiagrams(remaining);
    if (cloudSynced && onCloudCustomDiagramDelete) {
      onCloudCustomDiagramDelete(diagram.id);
    }
    if (viewingCustom && customDiagram?.id === diagram.id) {
      if (remaining.length > 0) {
        setSelectedCustomId(remaining[0].id);
      } else {
        setSelectedCustomId(null);
        setViewingCustom(false);
      }
    } else if (selectedCustomId === diagram.id) {
      setSelectedCustomId(remaining[0]?.id || null);
    }
    setActiveLabelId(null);
    onNotify?.('ok', `Deleted saved diagram "${diagram.title}".`);
  };

  const [showLabels, setShowLabels] = useState(true);
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  const [vernierReadingMm, setVernierReadingMm] = useState(23.4);
  const [lensObjectU, setLensObjectU] = useState(144);
  const [mirrorObjectU, setMirrorObjectU] = useState(160);
  const [snellTheta1, setSnellTheta1] = useState(42);
  const [snellN1, setSnellN1] = useState(1.0);
  const [snellN2, setSnellN2] = useState(1.5);
  const [ohmVoltage, setOhmVoltage] = useState(12);
  const [ohmResistance, setOhmResistance] = useState(6);

  // Timed Diagram Labeling Challenge state + cloud-synced personal bests
  const [bestScores, setBestScores] = useState<Record<string, number>>(() => loadDiagramBestScores());
  const [challengeActive, setChallengeActive] = useState(false);
  const [challengeSeconds, setChallengeSeconds] = useState(60);
  const [challengeScore, setChallengeScore] = useState(0);
  const [challengeStreak, setChallengeStreak] = useState(0);
  const [challengeHits, setChallengeHits] = useState(0);
  const [challengeMisses, setChallengeMisses] = useState(0);
  const [challengeQueue, setChallengeQueue] = useState<string[]>([]);
  const [challengeFeedback, setChallengeFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const hydratedScoresRef = useRef<string | null>(null);

  const [topicInput, setTopicInput] = useState(initialPassageTopic);
  const [detailsInput, setDetailsInput] = useState(initialPassageDetails);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardNotice, setGuardNotice] = useState<GuardNotice | null>(null);

  const FULL_W = 800;
  const FULL_H = 520;
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 4;

  const [diagramView, setDiagramView] = useState({ x: 0, y: 0, w: FULL_W, h: FULL_H });
  const [isPanning, setIsPanning] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const expandedSvgRef = useRef<SVGSVGElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startView: { x: number; y: number; w: number; h: number };
    moved: boolean;
  } | null>(null);
  const pinchStateRef = useRef<{
    startDist: number;
    startView: { x: number; y: number; w: number; h: number };
    midSvgX: number;
    midSvgY: number;
  } | null>(null);

  const clampDiagramView = useCallback(
    (next: { x: number; y: number; w: number; h: number }) => {
      const clampedW = Math.max(FULL_W / MAX_ZOOM, Math.min(FULL_W / MIN_ZOOM, next.w));
      const clampedH = (clampedW * FULL_H) / FULL_W;
      const isZoomed = clampedW < FULL_W - 0.5;
      const padX = isZoomed ? 36 : 0;
      const padY = isZoomed ? 24 : 0;
      const minX = -padX;
      const maxX = Math.max(-padX, FULL_W - clampedW + padX);
      const minY = -padY;
      const maxY = Math.max(-padY, FULL_H - clampedH + padY);
      return {
        x: Math.max(minX, Math.min(maxX, next.x)),
        y: Math.max(minY, Math.min(maxY, next.y)),
        w: clampedW,
        h: clampedH,
      };
    },
    []
  );

  const zoomLevel = FULL_W / diagramView.w;
  const isViewModified =
    Math.abs(diagramView.w - FULL_W) > 1 ||
    Math.abs(diagramView.x) > 0.5 ||
    Math.abs(diagramView.y) > 0.5;

  const resetDiagramView = useCallback(() => {
    setDiagramView({ x: 0, y: 0, w: FULL_W, h: FULL_H });
  }, []);

  const zoomDiagramAt = useCallback(
    (factor: number, focusX = FULL_W / 2, focusY = FULL_H / 2) => {
      setDiagramView((prev) => {
        const targetW = Math.max(FULL_W / MAX_ZOOM, Math.min(FULL_W / MIN_ZOOM, prev.w / factor));
        const targetH = (targetW * FULL_H) / FULL_W;
        const rx = (focusX - prev.x) / prev.w;
        const ry = (focusY - prev.y) / prev.h;
        return clampDiagramView({
          x: focusX - rx * targetW,
          y: focusY - ry * targetH,
          w: targetW,
          h: targetH,
        });
      });
    },
    [clampDiagramView]
  );

  const panDiagramBy = useCallback(
    (dxRatio: number, dyRatio: number) => {
      setDiagramView((prev) => {
        // If user clicks an arrow while at 1x, gently zoom in toward that side so movement is immediately visible.
        if (prev.w >= FULL_W - 1) {
          const targetW = FULL_W / 1.6;
          const targetH = FULL_H / 1.6;
          const baseX = (FULL_W - targetW) / 2;
          const baseY = (FULL_H - targetH) / 2;
          return clampDiagramView({
            x: baseX + dxRatio * targetW * 0.75,
            y: baseY + dyRatio * targetH * 0.75,
            w: targetW,
            h: targetH,
          });
        }
        return clampDiagramView({
          ...prev,
          x: prev.x + dxRatio * prev.w,
          y: prev.y + dyRatio * prev.h,
        });
      });
    },
    [clampDiagramView]
  );

  useEffect(() => {
    resetDiagramView();
  }, [selectedBuiltin, viewingCustom, customDiagram?.id, resetDiagramView]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded]);

  useEffect(() => {
    const activeSvg = isExpanded ? expandedSvgRef.current : svgRef.current;
    if (!activeSvg) return;
    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      e.preventDefault();
      const rect = activeSvg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      setDiagramView((prev) => {
        const focusX = prev.x + ((e.clientX - rect.left) / rect.width) * prev.w;
        const focusY = prev.y + ((e.clientY - rect.top) / rect.height) * prev.h;
        const targetW = Math.max(FULL_W / MAX_ZOOM, Math.min(FULL_W / MIN_ZOOM, prev.w / factor));
        const targetH = (targetW * FULL_H) / FULL_W;
        const rx = (focusX - prev.x) / prev.w;
        const ry = (focusY - prev.y) / prev.h;
        return clampDiagramView({
          x: focusX - rx * targetW,
          y: focusY - ry * targetH,
          w: targetW,
          h: targetH,
        });
      });
    };
    activeSvg.addEventListener('wheel', handleWheel, { passive: false });
    return () => activeSvg.removeEventListener('wheel', handleWheel);
  }, [isExpanded, clampDiagramView]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = svg.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      pinchStateRef.current = {
        startDist: Math.max(10, dist),
        startView: diagramView,
        midSvgX: diagramView.x + ((midX - rect.left) / Math.max(1, rect.width)) * diagramView.w,
        midSvgY: diagramView.y + ((midY - rect.top) / Math.max(1, rect.height)) * diagramView.h,
      };
      dragStateRef.current = null;
      setIsPanning(true);
      try {
        svg.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic events.
      }
      return;
    }

    if (activePointersRef.current.size === 1) {
      dragStateRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startView: diagramView,
        moved: false,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (activePointersRef.current.size === 2 && pinchStateRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / pinchStateRef.current.startDist;
      const sv = pinchStateRef.current.startView;
      const targetW = Math.max(FULL_W / MAX_ZOOM, Math.min(FULL_W / MIN_ZOOM, sv.w / Math.max(0.25, ratio)));
      const targetH = (targetW * FULL_H) / FULL_W;
      const rx = (pinchStateRef.current.midSvgX - sv.x) / sv.w;
      const ry = (pinchStateRef.current.midSvgY - sv.y) / sv.h;
      setDiagramView(
        clampDiagramView({
          x: pinchStateRef.current.midSvgX - rx * targetW,
          y: pinchStateRef.current.midSvgY - ry * targetH,
          w: targetW,
          h: targetH,
        })
      );
      return;
    }

    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dxPx = e.clientX - drag.startX;
    const dyPx = e.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dxPx, dyPx) < 4) return;
      drag.moved = true;
      setIsPanning(true);
      try {
        svg.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic events.
      }
    }

    const dxSvg = (dxPx / rect.width) * drag.startView.w;
    const dySvg = (dyPx / rect.height) * drag.startView.h;
    setDiagramView(
      clampDiagramView({
        ...drag.startView,
        x: drag.startView.x - dxSvg,
        y: drag.startView.y - dySvg,
      })
    );
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      setIsPanning(false);
    }
  };

  const filteredBuiltins = useMemo(
    () =>
      category === 'all'
        ? BUILTIN_DIAGRAMS
        : BUILTIN_DIAGRAMS.filter((d) => d.category === category),
    [category]
  );

  const activeBuiltin = BUILTIN_DIAGRAMS.find((d) => d.id === selectedBuiltin) || BUILTIN_DIAGRAMS[0];
  const displayMeta = viewingCustom && customDiagram ? customDiagram : activeBuiltin;
  const activeLabel = displayMeta.labels.find((l) => l.id === activeLabelId) || null;

  const activeDiagramKey =
    viewingCustom && customDiagram
      ? `custom:${customDiagram.title.slice(0, 40)}`
      : selectedBuiltin;

  const challengeTargetLabel =
    displayMeta.labels.find((l) => l.id === challengeQueue[0]) || null;

  const shuffleIds = useCallback((ids: string[]) => {
    const arr = ids.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, []);

  const persistBestScores = useCallback(
    (next: Record<string, number>) => {
      try {
        window.localStorage.setItem(DIAGRAM_SCORES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      if (cloudSynced && onCloudScoresSave) {
        try {
          const json = JSON.stringify(next);
          if (json.length <= 9800) {
            onCloudScoresSave(json);
          }
        } catch {
          // Ignore serialize errors
        }
      }
    },
    [cloudSynced, onCloudScoresSave]
  );

  // Merge cloud-synced personal best scores once per snapshot
  useEffect(() => {
    if (!cloudSynced || !cloudScoresJson || hydratedScoresRef.current === cloudScoresJson) return;
    hydratedScoresRef.current = cloudScoresJson;
    try {
      const parsed = JSON.parse(cloudScoresJson) as unknown;
      if (!parsed || typeof parsed !== 'object') return;
      setBestScores((prev) => {
        const merged: Record<string, number> = { ...prev };
        let changed = false;
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v > (merged[k] || 0)) {
            merged[k] = v;
            changed = true;
          }
        }
        if (changed) {
          try {
            window.localStorage.setItem(DIAGRAM_SCORES_KEY, JSON.stringify(merged));
          } catch {
            // Ignore storage errors
          }
        }
        return changed ? merged : prev;
      });
    } catch {
      // Ignore malformed cloud payload
    }
  }, [cloudSynced, cloudScoresJson]);

  const stopChallenge = useCallback(
    (finished = false) => {
      setChallengeActive(false);
      setShowLabels(true);
      setChallengeQueue([]);
      const currentBest = bestScores[activeDiagramKey] || 0;
      if (challengeScore > currentBest) {
        const updated = { ...bestScores, [activeDiagramKey]: challengeScore };
        setBestScores(updated);
        persistBestScores(updated);
        if (finished) {
          onNotify?.('ok', `New personal best: ${challengeScore} pts!`);
        }
        setChallengeFeedback({
          ok: true,
          text: `Drill complete! Final score: ${challengeScore} pts — new personal best!`,
        });
      } else if (finished || challengeHits + challengeMisses > 0) {
        setChallengeFeedback({
          ok: challengeScore > 0,
          text: `Drill ${finished ? 'complete' : 'ended'}. Score: ${challengeScore} pts (${challengeHits}/${challengeHits + challengeMisses} hits). Best: ${currentBest} pts.`,
        });
      }
    },
    [activeDiagramKey, bestScores, challengeHits, challengeMisses, challengeScore, onNotify, persistBestScores]
  );

  const startChallenge = useCallback(() => {
    const ids = displayMeta.labels.map((l) => l.id);
    if (ids.length === 0) return;
    setActiveLabelId(null);
    setShowLabels(false);
    setChallengeScore(0);
    setChallengeStreak(0);
    setChallengeHits(0);
    setChallengeMisses(0);
    setChallengeSeconds(60);
    setChallengeFeedback(null);
    setChallengeQueue(shuffleIds(ids));
    setChallengeActive(true);
  }, [displayMeta.labels, shuffleIds]);

  const handleChallengePick = useCallback(
    (id: string) => {
      if (!challengeActive || !challengeTargetLabel) return;
      if (id === challengeTargetLabel.id) {
        const nextStreak = challengeStreak + 1;
        const gain = 10 + challengeStreak * 2;
        setChallengeStreak(nextStreak);
        setChallengeScore((s) => s + gain);
        setChallengeHits((h) => h + 1);
        setChallengeFeedback({
          ok: true,
          text: `Correct! "${challengeTargetLabel.label}" (+${gain} pts${nextStreak > 1 ? `, ${nextStreak}× streak` : ''})`,
        });
        setChallengeQueue((prev) => {
          const rest = prev.slice(1);
          if (rest.length > 0) return rest;
          const allIds = displayMeta.labels.map((l) => l.id);
          const reshuffled = shuffleIds(allIds);
          if (reshuffled.length > 1 && reshuffled[0] === id) {
            [reshuffled[0], reshuffled[1]] = [reshuffled[1], reshuffled[0]];
          }
          return reshuffled;
        });
      } else {
        const wrongItem = displayMeta.labels.find((l) => l.id === id);
        setChallengeStreak(0);
        setChallengeMisses((m) => m + 1);
        setChallengeFeedback({
          ok: false,
          text: `Not quite${wrongItem ? ` — that dot is "${wrongItem.label}"` : ''}. Find "${challengeTargetLabel.label}".`,
        });
      }
    },
    [challengeActive, challengeStreak, challengeTargetLabel, displayMeta.labels, shuffleIds]
  );

  // 1-second countdown timer while timed diagram challenge is active
  useEffect(() => {
    if (!challengeActive) return;
    if (challengeSeconds <= 0) {
      stopChallenge(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setChallengeSeconds((sec) => sec - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [challengeActive, challengeSeconds, stopChallenge]);

  // Reset active drill cleanly when switching diagrams
  useEffect(() => {
    setChallengeActive(false);
    setChallengeQueue([]);
    setChallengeFeedback(null);
  }, [activeDiagramKey]);

  // Vernier callipers live reading breakdown (LC = 0.1 mm = 0.01 cm)
  const vernierMsd = Math.floor(vernierReadingMm);
  const vernierVsd = Math.round((vernierReadingMm - vernierMsd) * 10);
  const vernierTotalCm = (vernierMsd / 10 + vernierVsd * 0.01).toFixed(2);

  const handleGenerateCustom = async (presetTopic?: string) => {
    const queryTopic = (presetTopic ?? topicInput).trim();
    if (presetTopic) setTopicInput(presetTopic);
    if (queryTopic.length < 3) {
      setError('Enter any textbook diagram topic (for example: Parts of a Flower, Human Kidney, Electrolysis of Water).');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setGuardNotice(null);
    try {
      const response = await fetchWithBackoff('/api/textbook-diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: queryTopic,
          details: detailsInput.trim(),
          language,
        }),
      });
      const payload = await parseJsonSafe<
        TextbookDiagramData & {
          error?: string;
          guardReason?: 'vulgar' | 'wrong_subject';
          detectedSubject?: string;
          suggestedSection?: string;
        }
      >(response);
      if (!response.ok || !Array.isArray(payload.shapes) || !Array.isArray(payload.labels)) {
        if (payload.guardReason) {
          setGuardNotice({
            reason: payload.guardReason,
            message: payload.error || 'This input does not belong in Textbook Diagrams.',
            detectedSubject: payload.detectedSubject,
            suggestedSection: payload.suggestedSection,
          });
        }
        throw new Error(payload.error || 'Could not generate that diagram. Please try a clearer topic.');
      }
      const normalized: TextbookDiagramData = {
        id: payload.id || `td-${Date.now()}`,
        title: payload.title || queryTopic,
        subject: payload.subject || 'other',
        subtitle: payload.subtitle || `Labeled textbook diagram of ${queryTopic}.`,
        bgColor: payload.bgColor || '#fdfaf3',
        shapes: payload.shapes,
        labels: payload.labels,
        legend: Array.isArray(payload.legend) ? payload.legend : undefined,
        keyPoints: Array.isArray(payload.keyPoints) ? payload.keyPoints : [],
        language: payload.language || language,
        createdAt: payload.createdAt || new Date().toISOString(),
      };
      const nextLibrary = [
        normalized,
        ...customDiagrams.filter((d) => d.id !== normalized.id),
      ].slice(0, MAX_SAVED_CUSTOM_DIAGRAMS);
      setCustomDiagrams(nextLibrary);
      persistLocalCustomDiagrams(nextLibrary);
      setSelectedCustomId(normalized.id);
      setViewingCustom(true);
      setActiveLabelId(null);
      setShowLabels(true);
      if (cloudSynced && onCloudCustomDiagramSave) {
        void Promise.resolve(onCloudCustomDiagramSave(normalized)).then((saved) => {
          if (saved === false) {
            onNotify?.('ok', `Saved "${normalized.title}" locally (too large for cloud sync).`);
          } else {
            onNotify?.('ok', `Drew and synced diagram "${normalized.title}".`);
          }
        });
      } else {
        onNotify?.('ok', `Drew and saved diagram "${normalized.title}".`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Diagram generation failed.';
      setError(msg);
      onNotify?.('error', msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const getSafeFilename = () =>
    displayMeta.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'lumen-diagram';

  const serializeFullSvg = () => {
    const svg = isExpanded ? expandedSvgRef.current || svgRef.current : svgRef.current;
    if (!svg) return null;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('viewBox', `0 0 ${FULL_W} ${FULL_H}`);
    clone.setAttribute('width', String(FULL_W));
    clone.setAttribute('height', String(FULL_H));
    return new XMLSerializer().serializeToString(clone);
  };

  const handleDownloadSvg = () => {
    const serialized = serializeFullSvg();
    if (!serialized) return;
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${getSafeFilename()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('ok', 'Downloaded SVG diagram.');
  };

  const handleDownloadPng = () => {
    const serialized = serializeFullSvg();
    if (!serialized) return;
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2400;
      canvas.height = 1560;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#fdfaf3';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const dlUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = dlUrl;
            a.download = `${getSafeFilename()}.png`;
            a.click();
            URL.revokeObjectURL(dlUrl);
            onNotify?.('ok', 'Downloaded crisp PNG diagram.');
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const renderDiagramControls = (fullscreen: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rule/80 bg-paper/75 px-3 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => zoomDiagramAt(1.3)}
          disabled={zoomLevel >= MAX_ZOOM - 0.02}
          aria-label="Zoom in diagram"
          title="Zoom in"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-40 cursor-pointer"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[46px] text-center font-mono text-[11px] font-bold tabular-nums text-[#202b43] dark:text-[#f3f0e8]">
          {Math.round(zoomLevel * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomDiagramAt(1 / 1.3)}
          disabled={zoomLevel <= MIN_ZOOM + 0.02}
          aria-label="Zoom out diagram"
          title="Zoom out"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-40 cursor-pointer"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 hidden h-4 w-px bg-rule sm:inline-block" aria-hidden="true" />

        <div className="flex items-center gap-1" role="group" aria-label="Pan diagram">
          <button
            type="button"
            onClick={() => panDiagramBy(-0.22, 0)}
            aria-label="Move view left"
            title="Pan left"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => panDiagramBy(0, -0.22)}
            aria-label="Move view up"
            title="Pan up"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => panDiagramBy(0, 0.22)}
            aria-label="Move view down"
            title="Pan down"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => panDiagramBy(0.22, 0)}
            aria-label="Move view right"
            title="Pan right"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {isViewModified && (
          <button
            type="button"
            onClick={resetDiagramView}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#641c32]/35 dark:border-[#d9708e]/35 bg-[#f8efd6] dark:bg-[#272013] px-2.5 text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f2e4c2] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1 text-[11px] font-medium text-ink-muted md:inline-flex">
          <Move className="h-3 w-3 text-[#641c32] dark:text-[#f4a4b8]" />
          <span>Drag to move · Scroll or pinch to zoom</span>
        </span>
        {!fullscreen && (
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rule bg-sheet px-2.5 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 hover:text-[#641c32] dark:hover:text-[#f4a4b8] cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" />
            <span>Expand</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderInteractiveSvg = (targetRef: React.RefObject<SVGSVGElement | null>, fullscreen: boolean) => (
    <svg
      ref={targetRef}
      viewBox={`${diagramView.x} ${diagramView.y} ${diagramView.w} ${diagramView.h}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      className={`mx-auto block w-full touch-none select-none ${
        fullscreen ? 'max-h-[calc(100vh-195px)] max-w-full' : 'max-w-[960px]'
      } ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
      role="img"
      aria-label={displayMeta.title}
    >
      <defs>
        <marker id="td-arrow-dark" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#202b43" />
        </marker>
        <marker id="td-arrow-light" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#ffffff" />
        </marker>
        <marker id="td-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#1d4ed8" />
        </marker>
        <filter id="td-soft-shadow" x="-12%" y="-12%" width="124%" height="128%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1e293b" floodOpacity="0.14" />
        </filter>
        {/* Anatomy & Organ Gradients */}
        <linearGradient id="td-heart-wall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a33f3f" />
          <stop offset="100%" stopColor="#6f2424" />
        </linearGradient>
        <linearGradient id="td-red-vessel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e36464" />
          <stop offset="100%" stopColor="#b53333" />
        </linearGradient>
        <linearGradient id="td-blue-vessel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#588bc4" />
          <stop offset="100%" stopColor="#315e93" />
        </linearGradient>
        <radialGradient id="td-vitreous-grad" cx="42%" cy="46%" r="58%">
          <stop offset="0%" stopColor="#edf8fc" />
          <stop offset="100%" stopColor="#cae5f2" />
        </radialGradient>
        <linearGradient id="td-cornea-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#b8e1f5" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#e6f5fc" stopOpacity="0.78" />
        </linearGradient>
        <radialGradient id="td-lens-grad" cx="35%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cde6f2" />
        </radialGradient>
        {/* Geography / Soil / Earth Gradients */}
        <linearGradient id="td-sky-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b8def5" />
          <stop offset="100%" stopColor="#e6f4fc" />
        </linearGradient>
        <linearGradient id="td-topsoil-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6c4529" />
          <stop offset="100%" stopColor="#7f5434" />
        </linearGradient>
        <linearGradient id="td-subsoil-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a06a3f" />
          <stop offset="100%" stopColor="#bc8455" />
        </linearGradient>
        <linearGradient id="td-bedrock-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#767b82" />
          <stop offset="100%" stopColor="#585d64" />
        </linearGradient>
        <radialGradient id="td-earth-ocean" cx="34%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#5e90bd" />
          <stop offset="100%" stopColor="#35587c" />
        </radialGradient>
        <radialGradient id="td-mantle-grad" cx="0%" cy="100%" r="100%">
          <stop offset="0%" stopColor="#eb982e" />
          <stop offset="55%" stopColor="#d96a26" />
          <stop offset="100%" stopColor="#b3441b" />
        </radialGradient>
        <radialGradient id="td-outer-core" cx="0%" cy="100%" r="100%">
          <stop offset="0%" stopColor="#fae06b" />
          <stop offset="100%" stopColor="#e8a427" />
        </radialGradient>
        <radialGradient id="td-inner-core" cx="0%" cy="100%" r="100%">
          <stop offset="0%" stopColor="#fffbe0" />
          <stop offset="100%" stopColor="#f5cf53" />
        </radialGradient>
      </defs>

      <rect
        x="0"
        y="0"
        width="800"
        height="520"
        rx="14"
        fill={viewingCustom && customDiagram?.bgColor ? customDiagram.bgColor : '#fdfaf3'}
      />

      {/* Title stamp inside exported SVG/PNG */}
      <text
        x="400"
        y="32"
        textAnchor="middle"
        fontSize="15"
        fontWeight="700"
        fill="#202b43"
        fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
      >
        {displayMeta.title}
      </text>

      {/* Diagram Artwork */}
      {viewingCustom && customDiagram ? (
        <g>
          {customDiagram.shapes.map((shape, idx) => (
            <DeclarativeShape
              key={shape.id || `sh-${idx}`}
              shape={shape}
              highlighted={Boolean(activeLabel?.partId && shape.id === activeLabel.partId)}
            />
          ))}
        </g>
      ) : (
        <BuiltinDiagramArt
          id={selectedBuiltin}
          vernierReadingMm={vernierReadingMm}
          lensObjectU={lensObjectU}
          mirrorObjectU={mirrorObjectU}
          snellTheta1={snellTheta1}
          snellN1={snellN1}
          snellN2={snellN2}
          ohmVoltage={ohmVoltage}
          ohmResistance={ohmResistance}
          highlightPart={activeLabel?.partId}
        />
      )}

      {/* Interactive Leader-Line Callout Labels */}
      <CalloutLayer
        labels={displayMeta.labels}
        showLabels={showLabels}
        activeLabelId={activeLabelId}
        onSelect={(id) => {
          if (challengeActive) {
            handleChallengePick(id);
            return;
          }
          setActiveLabelId((prev) => (prev === id ? null : id));
        }}
      />

      {/* Legend */}
      {displayMeta.legend && displayMeta.legend.length > 0 && (
        <g transform="translate(26 496)">
          {displayMeta.legend.map((item, idx) => {
            const step = Math.min(180, Math.floor(748 / Math.max(1, displayMeta.legend!.length)));
            return (
              <g key={`${item.label}-${idx}`} transform={`translate(${idx * step}, 0)`}>
                <rect x="0" y="-9" width="12" height="12" rx="3" fill={item.color} stroke="#202b43" strokeWidth="0.6" />
                <text x="17" y="1" fontSize="10.2" fontWeight="600" fill="#334155" fontFamily="Plus Jakarta Sans, sans-serif">
                  {item.label}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );

  return (
    <div className="stagger-rise space-y-6">
      {/* Custom Diagram Prompt Card */}
      <div className="rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule/80 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              All-Subject Textbook Diagram Studio (Study Topics Only) · {LANGUAGE_MAP[language].shortLabel}
            </p>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              Labeled Diagrams for Every Subject
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Browse diagrams across Biology, Geography, Physics, Chemistry, Maths, Economics &amp; Commerce, History &amp; Civics, Computer Science, and Literature—or draw any custom study diagram.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CUSTOM_EXAMPLES.slice(0, 4).map((ex) => (
              <button
                key={ex}
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerateCustom(ex)}
                className="min-h-[30px] rounded-lg border border-rule bg-paper/70 px-2.5 py-1 text-[11px] font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/45 dark:hover:border-[#e68ea6]/45 hover:text-[#641c32] dark:hover:text-[#f4a4b8] disabled:opacity-60 cursor-pointer"
              >
                + {ex}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <label className="md:col-span-5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
            <span>Diagram to Draw</span>
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isGenerating) {
                  e.preventDefault();
                  void handleGenerateCustom();
                }
              }}
              placeholder="e.g. Human Kidney, Circular Flow, OSI Model, Plot Pyramid, Volcano, AC Generator"
              className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] px-3 py-2 text-sm font-normal text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
            />
          </label>
          <label className="md:col-span-5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
            <span>Specific Labels or Context (Optional)</span>
            <input
              type="text"
              value={detailsInput}
              onChange={(e) => setDetailsInput(e.target.value)}
              placeholder="e.g. Include cortex, medulla, renal pelvis, ureter"
              className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] dark:bg-[#131823] px-3 py-2 text-sm font-normal text-[#202b43] dark:text-[#f3f0e8] focus:border-[#641c32] focus:outline-none"
            />
          </label>
          <div className="flex items-end md:col-span-2">
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerateCustom()}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#641c32] px-4 py-2 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] disabled:opacity-60 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Drawing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#d4af61]" />
                  <span>Draw Diagram</span>
                </>
              )}
            </button>
          </div>
        </div>

        {guardNotice ? (
          <div className="mt-3">
            <GuardNoticeBanner
              notice={guardNotice}
              onDismiss={() => {
                setGuardNotice(null);
                setError(null);
              }}
              onNavigateView={onNavigateView}
            />
          </div>
        ) : (
          error && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 dark:bg-[#311418] px-3 py-2 text-xs text-red-900 dark:text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )
        )}
      </div>

      {/* Category + Handcrafted Library Selector */}
      <div className="space-y-3 rounded-2xl border border-rule bg-sheet p-5 shadow-[0_10px_32px_-18px_rgba(32,43,67,0.16)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-paper p-1">
            {CATEGORY_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCategory(tab.id);
                    const next =
                      tab.id === 'all'
                        ? BUILTIN_DIAGRAMS[0]
                        : BUILTIN_DIAGRAMS.find((d) => d.category === tab.id);
                    if (next) {
                      setSelectedBuiltin(next.id);
                      setViewingCustom(false);
                      setActiveLabelId(null);
                    }
                  }}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active ? 'bg-sheet text-[#641c32] dark:text-[#f4a4b8] shadow-xs' : 'text-ink-muted hover:text-[#202b43] dark:hover:text-[#f5f2eb]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {customDiagrams.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#641c32] dark:text-[#f4a4b8]">
                {cloudSynced ? (
                  <Cloud className="h-3.5 w-3.5 text-emerald-ok" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>My Saved ({customDiagrams.length}):</span>
              </span>
              {customDiagrams.map((cd) => {
                const active = viewingCustom && customDiagram?.id === cd.id;
                return (
                  <div
                    key={cd.id}
                    className={`inline-flex min-h-[34px] items-center rounded-lg border text-xs font-semibold ${
                      active
                        ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                        : 'border-rule bg-paper text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomId(cd.id);
                        setViewingCustom(true);
                        setActiveLabelId(null);
                      }}
                      className="px-2.5 py-1 cursor-pointer"
                    >
                      {cd.title.slice(0, 24)}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomDiagram(cd)}
                      aria-label={`Delete saved diagram ${cd.title}`}
                      className="mr-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-ink-muted hover:bg-coral-soft hover:text-coral-err cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filteredBuiltins.map((d) => {
            const active = !viewingCustom && selectedBuiltin === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setSelectedBuiltin(d.id);
                  setViewingCustom(false);
                  setActiveLabelId(null);
                }}
                className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#641c32] dark:border-[#d9708e] bg-[#f8efd6] dark:bg-[#272013] text-[#641c32] dark:text-[#f4a4b8]'
                    : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                }`}
              >
                {d.title.split(' (')[0]}
              </button>
            );
          })}
        </div>

        {/* Main Diagram Header & Actions */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-t border-rule/80 pt-4">
          <div>
            <p className="text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] uppercase tracking-wide">
              {viewingCustom && customDiagram
                ? `${customDiagram.subject.replace('economics_commerce', 'economics & commerce').replace('history_civics', 'history & civics').replace('_', ' ')} · Custom Generated Diagram`
                : `${activeBuiltin.category.replace('economics_commerce', 'economics & commerce').replace('history_civics', 'history & civics').replace('_', ' ')} · Textbook Reference Diagram`}
            </p>
            <h3 className="font-display mt-0.5 text-2xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
              {displayMeta.title}
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-[#202b43]/75 dark:text-[#d5dbe7]">{displayMeta.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (challengeActive) {
                  stopChallenge();
                } else {
                  startChallenge();
                }
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                challengeActive
                  ? 'border-coral-err bg-coral-soft text-coral-err'
                  : 'border-[#d4af61]/70 bg-[#faf2e3] dark:bg-[#1e1b15] text-[#641c32] dark:text-[#f4a4b8] hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b]'
              }`}
            >
              {challengeActive ? <X className="h-3.5 w-3.5" /> : <Timer className="h-3.5 w-3.5" />}
              <span>{challengeActive ? 'End Drill' : '60s Label Drill'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLabels((s) => !s)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 cursor-pointer"
            >
              {showLabels ? <EyeOff className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" /> : <Eye className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" />}
              <span>{showLabels ? 'Hide Labels (Quiz)' : 'Show Labels'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#641c32] px-3 py-1.5 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#d4af61]" />
              <span>SVG</span>
            </button>
          </div>
        </div>

        {/* Timed Diagram Labeling Challenge Banner */}
        {challengeActive && challengeTargetLabel && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#641c32]/40 dark:border-[#d9708e]/40 bg-gradient-to-r from-[#641c32] to-[#202b43] px-4 py-3 text-[#f5ebd7]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d4af61]/20 font-mono text-sm font-bold text-[#d4af61] tabular-nums">
                {challengeSeconds}s
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-wide text-[#d4af61] uppercase">
                  Tap the matching label dot on the diagram
                </p>
                <p className="font-display text-lg font-bold leading-tight">
                  {challengeTargetLabel.label}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
              <span>Score: <strong className="text-[#d4af61]">{challengeScore}</strong></span>
              <span>Streak: <strong className="text-emerald-300">{challengeStreak}</strong></span>
              <span>Hits: {challengeHits}/{challengeHits + challengeMisses}</span>
            </div>
          </div>
        )}
        {challengeFeedback && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              challengeFeedback.ok
                ? 'border-emerald-ok/40 bg-emerald-soft text-emerald-950 dark:text-emerald-200'
                : 'border-coral-err/40 bg-coral-soft text-red-950 dark:text-red-200'
            }`}
          >
            {challengeFeedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-ok" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-coral-err" />
            )}
            <span>{challengeFeedback.text}</span>
          </div>
        )}
        {!challengeActive && (bestScores[activeDiagramKey] || 0) > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d4af61]/45 bg-[#faf2e3]/80 dark:bg-[#1e1b15]/80 px-3.5 py-2 text-xs text-[#202b43] dark:text-[#f3f0e8]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#641c32] dark:text-[#f4a4b8]">
              <Award className="h-4 w-4 text-[#d4af61]" />
              <span>Personal Best on this diagram: {bestScores[activeDiagramKey]} pts</span>
              {cloudSynced && (
                <span className="inline-flex items-center gap-1 font-normal text-emerald-ok">
                  <Cloud className="h-3 w-3" />
                  <span>Synced</span>
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={startChallenge}
              className="inline-flex items-center gap-1 font-bold text-[#641c32] dark:text-[#f4a4b8] hover:underline cursor-pointer"
            >
              <Play className="h-3 w-3" />
              <span>Beat record</span>
            </button>
          </div>
        )}

        {/* Interactive Convex Lens Ray Diagram Slider */}
        {!viewingCustom && selectedBuiltin === 'ray_convex_lens' && (() => {
          const f = 60;
          const u = lensObjectU;
          const atF = Math.abs(u - f) <= 2.5;
          const v = atF ? null : (f * u) / (u - f);
          const m = v !== null ? -v / u : null;
          const nature = atF
            ? 'Image at Infinity (parallel rays)'
            : v! < 0
              ? 'Virtual · Erect · Magnified'
              : Math.abs(u - 2 * f) <= 4
                ? 'Real · Inverted · Same Size'
                : u > 2 * f
                  ? 'Real · Inverted · Diminished'
                  : 'Real · Inverted · Magnified';
          const presets = [
            { label: 'Beyond 2F₁', value: 144 },
            { label: 'At 2F₁', value: 120 },
            { label: 'F₁–2F₁', value: 88 },
            { label: 'At F₁', value: 60 },
            { label: 'Inside F₁', value: 36 },
          ];
          return (
            <div className="space-y-3 rounded-xl border border-[#d4af61]/55 bg-[#faf2e3] dark:bg-[#1e1b15] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex-1 min-w-[200px] text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Object Distance u = −{u} (f = +60, 2f = 120)</span>
                  <input
                    type="range"
                    min={24}
                    max={180}
                    step={2}
                    value={u}
                    onChange={(e) => setLensObjectU(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#641c32] cursor-pointer"
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setLensObjectU(p.value)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        Math.abs(u - p.value) <= 3
                          ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                          : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tabular-nums">
                <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                  v = <strong>{v === null ? '∞' : `${v > 0 ? '+' : ''}${Math.round(v)}`}</strong>
                </span>
                <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                  m = <strong>{m === null ? '∞' : m.toFixed(2)}</strong>
                </span>
                <span className="rounded-lg bg-[#641c32] px-3 py-1 font-sans text-xs font-bold text-[#f5ebd7]">
                  {nature}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Interactive Concave Mirror Ray Diagram Slider */}
        {!viewingCustom && selectedBuiltin === 'ray_concave_mirror' && (() => {
          const f = 60;
          const u = mirrorObjectU;
          const atF = Math.abs(u - f) <= 2.5;
          const v = atF ? null : (f * u) / (u - f);
          const m = v !== null ? -v / u : null;
          const nature = atF
            ? 'Image at Infinity (parallel rays)'
            : v! < 0
              ? 'Virtual · Erect · Magnified'
              : Math.abs(u - 2 * f) <= 4
                ? 'Real · Inverted · Same Size'
                : u > 2 * f
                  ? 'Real · Inverted · Diminished'
                  : 'Real · Inverted · Magnified';
          const presets = [
            { label: 'Beyond C', value: 160 },
            { label: 'At C', value: 120 },
            { label: 'F–C', value: 88 },
            { label: 'At F', value: 60 },
            { label: 'Inside F', value: 36 },
          ];
          return (
            <div className="space-y-3 rounded-xl border border-[#d4af61]/55 bg-[#faf2e3] dark:bg-[#1e1b15] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex-1 min-w-[200px] text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Object Distance u = −{u} (f = −60, R = −120)</span>
                  <input
                    type="range"
                    min={24}
                    max={180}
                    step={2}
                    value={u}
                    onChange={(e) => setMirrorObjectU(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#641c32] cursor-pointer"
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setMirrorObjectU(p.value)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        Math.abs(u - p.value) <= 3
                          ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                          : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tabular-nums">
                <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                  v = <strong>{v === null ? '∞' : `${v > 0 ? '-' : '+'}${Math.abs(Math.round(v))}`}</strong>
                </span>
                <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                  m = <strong>{m === null ? '∞' : m.toFixed(2)}</strong>
                </span>
                <span className="rounded-lg bg-[#641c32] px-3 py-1 font-sans text-xs font-bold text-[#f5ebd7]">
                  {nature}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Interactive Snell's Law Refraction Slider */}
        {!viewingCustom && selectedBuiltin === 'ray_snells_law' && (() => {
          const rad1 = (snellTheta1 * Math.PI) / 180;
          const sin2 = (snellN1 / snellN2) * Math.sin(rad1);
          const isTir = sin2 > 1;
          const deg2 = isTir ? null : (Math.asin(Math.max(-1, Math.min(1, sin2))) * 180) / Math.PI;
          const criticalDeg = snellN1 > snellN2 ? (Math.asin(snellN2 / snellN1) * 180) / Math.PI : null;
          const mediaPresets = [
            { label: 'Air → Glass', n1: 1.0, n2: 1.5 },
            { label: 'Air → Water', n1: 1.0, n2: 1.33 },
            { label: 'Glass → Air', n1: 1.5, n2: 1.0 },
            { label: 'Water → Air', n1: 1.33, n2: 1.0 },
          ];
          return (
            <div className="space-y-3 rounded-xl border border-[#d4af61]/55 bg-[#faf2e3] dark:bg-[#1e1b15] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex-1 min-w-[200px] text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Angle of Incidence θ₁ = {snellTheta1}°</span>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={1}
                    value={snellTheta1}
                    onChange={(e) => setSnellTheta1(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#641c32] cursor-pointer"
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {mediaPresets.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setSnellN1(p.n1);
                        setSnellN2(p.n2);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        snellN1 === p.n1 && snellN2 === p.n2
                          ? 'border-[#641c32] dark:border-[#d9708e] bg-[#641c32] text-[#f5ebd7]'
                          : 'border-rule bg-sheet text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tabular-nums">
                <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                  θ₂ = <strong>{deg2 === null ? 'TIR' : `${deg2.toFixed(1)}°`}</strong>
                </span>
                <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                  θc = <strong>{criticalDeg === null ? 'None' : `${criticalDeg.toFixed(1)}°`}</strong>
                </span>
                <span className={`rounded-lg px-3 py-1 font-sans text-xs font-bold ${isTir ? 'bg-[#7c3aed] text-white' : 'bg-[#641c32] text-[#f5ebd7]'}`}>
                  {isTir ? 'Total Internal Reflection!' : snellN2 > snellN1 ? 'Bends Toward Normal' : 'Bends Away from Normal'}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Interactive Ohm's Law Circuit Sliders */}
        {!viewingCustom && selectedBuiltin === 'ohms_law_circuit' && (() => {
          const currentA = ohmVoltage / Math.max(0.5, ohmResistance);
          const powerW = ohmVoltage * currentA;
          return (
            <div className="space-y-3 rounded-xl border border-[#d4af61]/55 bg-[#faf2e3] dark:bg-[#1e1b15] px-4 py-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Battery Voltage V = {ohmVoltage} V</span>
                  <input
                    type="range"
                    min={1}
                    max={24}
                    step={1}
                    value={ohmVoltage}
                    onChange={(e) => setOhmVoltage(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#641c32] cursor-pointer"
                  />
                </label>
                <label className="text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
                  <span>Load Resistance R = {ohmResistance} Ω</span>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    step={1}
                    value={ohmResistance}
                    onChange={(e) => setOhmResistance(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#641c32] cursor-pointer"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs tabular-nums">
                <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                  I = V/R = <strong>{currentA.toFixed(2)} A</strong>
                </span>
                <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                  P = VI = <strong>{powerW.toFixed(1)} W</strong>
                </span>
                <span className="rounded-lg bg-[#641c32] px-3 py-1 font-sans text-xs font-bold text-[#f5ebd7]">
                  {currentA >= 3 ? 'High Current · Bright Glow' : currentA >= 1.2 ? 'Moderate Current' : 'Low Current · Dim'}
                </span>
              </div>
            </div>
          );
        })()}

        {/* Interactive Vernier Callipers Slider */}
        {!viewingCustom && selectedBuiltin === 'vernier_callipers' && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#d4af61]/55 bg-[#faf2e3] dark:bg-[#1e1b15] px-4 py-3">
            <label className="flex-1 min-w-[200px] text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8]">
              <span>Slide Movable Jaw ({vernierReadingMm.toFixed(1)} mm)</span>
              <input
                type="range"
                min={0}
                max={42}
                step={0.1}
                value={vernierReadingMm}
                onChange={(e) => setVernierReadingMm(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#641c32] cursor-pointer"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
              <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                MSR: <strong>{(vernierMsd / 10).toFixed(1)} cm</strong>
              </span>
              <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43] dark:text-[#f3f0e8]">
                VSD: <strong>{vernierVsd}</strong> × 0.01
              </span>
              <span className="rounded-lg bg-[#641c32] px-3 py-1 font-bold text-[#f5ebd7]">
                Total: {vernierTotalCm} cm ({vernierReadingMm.toFixed(1)} mm)
              </span>
            </div>
          </div>
        )}

        {/* Pan & Zoom Controls + Movable SVG Canvas */}
        <div className="space-y-2.5">
          {renderDiagramControls(false)}
          <div className="overflow-hidden rounded-2xl border border-rule bg-[#fdfaf3] p-2 sm:p-3">
            {renderInteractiveSvg(svgRef, false)}
          </div>
        </div>

        {/* Active Callout Explanation Bar */}
        <div className="rounded-xl border border-[#d4af61]/45 bg-[#faf2e3]/70 dark:bg-[#1e1b15]/70 px-4 py-3 text-sm">
          {activeLabel ? (
            <div>
              <p className="text-xs font-bold text-[#641c32] dark:text-[#f4a4b8] uppercase tracking-wide">
                Selected Part · {activeLabel.label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">{activeLabel.description}</p>
            </div>
          ) : (
            <p className="text-xs text-[#202b43]/80 dark:text-[#d5dbe7]">
              Tip: Click or tap any label on the diagram to highlight that part and inspect its exam function. Use <strong>Hide Labels (Quiz)</strong> to test yourself.
            </p>
          )}
        </div>

        {/* Exam Revision Key Points */}
        {displayMeta.keyPoints.length > 0 && (
          <div className="grid grid-cols-1 gap-3 border-t border-rule/80 pt-4 sm:grid-cols-3">
            {displayMeta.keyPoints.map((pt, idx) => (
              <div key={idx} className="rounded-xl border border-rule bg-paper/55 px-3.5 py-2.5">
                <p className="font-mono text-[11px] font-bold text-[#641c32] dark:text-[#f4a4b8]">Key Point 0{idx + 1}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">{pt}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen Expanded Diagram Modal */}
      {isExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Expanded diagram: ${displayMeta.title}`}
          className="fixed inset-0 z-50 flex flex-col bg-[#1b2232]/80 p-3 backdrop-blur-xs sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsExpanded(false);
          }}
        >
          <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-3 rounded-2xl border border-rule bg-sheet p-4 shadow-2xl sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule/80 pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#641c32] dark:text-[#f4a4b8]">
                  Expanded Diagram View
                </p>
                <h3 className="font-display text-lg font-bold text-[#202b43] dark:text-[#f3f0e8] sm:text-xl">
                  {displayMeta.title}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLabels((s) => !s)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 cursor-pointer"
                >
                  {showLabels ? <EyeOff className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" /> : <Eye className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" />}
                  <span>{showLabels ? 'Hide Labels' : 'Show Labels'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#641c32]/50 dark:hover:border-[#e68ea6]/50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#641c32] dark:text-[#f4a4b8]" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  aria-label="Close expanded diagram"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#641c32] px-3 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {renderDiagramControls(true)}

            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-rule bg-[#fdfaf3] p-2 sm:p-3">
              {renderInteractiveSvg(expandedSvgRef, true)}
            </div>

            {activeLabel && (
              <div className="rounded-xl border border-[#d4af61]/45 bg-[#faf2e3]/80 dark:bg-[#1e1b15]/80 px-4 py-2 text-xs text-[#202b43] dark:text-[#f3f0e8]">
                <strong className="text-[#641c32] dark:text-[#f4a4b8]">{activeLabel.label}:</strong> {activeLabel.description}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
