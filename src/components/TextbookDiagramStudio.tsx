import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Atom,
  BookOpen,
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
  RotateCcw,
  Sigma,
  Sparkles,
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
  | 'soil_layers'
  | 'india_map'
  | 'earth_layers'
  | 'vernier_callipers'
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
      { id: 'laksh', partId: 'laksh', label: 'Lakshadweep Islands', description: 'Coral island group in the Arabian Sea off the Malabar coast of Kerala.', targetX: 285, targetY: 394, labelX: 162, labelY: 416, side: 'left' },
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
      { id: 'pt', partId: 'pt', label: 'Point (cos θ, sin θ)', description: 'Horizontal projection equals cos θ; vertical height equals sin θ on a radius-1 circle.', targetX: 472, targetY: 166, labelX: 638, labelY: 252, side: 'right' },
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
      { id: 'leg', partId: 'leg', label: 'Legislature (Parliament)', description: 'Makes and amends laws, approves budgets, and debates national policy.', targetX: 400, targetY: 146, labelX: 638, labelY: 120, side: 'right' },
      { id: 'exec', partId: 'exec', label: 'Executive (Government)', description: 'Implements and enforces laws through ministries, cabinet, and administration.', targetX: 292, targetY: 332, labelX: 162, labelY: 274, side: 'left' },
      { id: 'jud', partId: 'jud', label: 'Judiciary (Courts)', description: 'Interprets laws independently and protects citizens’ constitutional rights.', targetX: 508, targetY: 332, labelX: 638, labelY: 274, side: 'right' },
      { id: 'checks', partId: 'checks', label: 'Checks & Balances', description: 'Mutual oversight ensures no single branch becomes unchecked or authoritarian.', targetX: 400, targetY: 262, labelX: 162, labelY: 140, side: 'left' },
      { id: 'const', partId: 'const', label: 'Constitution', description: 'Supreme foundational law from which all three branches derive their powers.', targetX: 400, targetY: 424, labelX: 638, labelY: 416, side: 'right' },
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
      { id: 'input', partId: 'input', label: 'Input Unit', description: 'Converts external data (keyboard, mouse, sensor) into binary form for processing.', targetX: 248, targetY: 242, labelX: 162, labelY: 170, side: 'left' },
      { id: 'cu', partId: 'cu', label: 'Control Unit (CU)', description: 'Directs fetch–decode–execute cycles and coordinates all buses and components.', targetX: 400, targetY: 176, labelX: 162, labelY: 96, side: 'left' },
      { id: 'alu', partId: 'alu', label: 'ALU (Arithmetic & Logic)', description: 'Performs addition, subtraction, comparisons, and Boolean logic operations.', targetX: 400, targetY: 256, labelX: 638, labelY: 108, side: 'right' },
      { id: 'memory', partId: 'memory', label: 'Primary Memory (RAM)', description: 'Temporarily stores active instructions and data for fast CPU access (volatile).', targetX: 400, targetY: 368, labelX: 162, labelY: 372, side: 'left' },
      { id: 'storage', partId: 'storage', label: 'Secondary Storage', description: 'Non-volatile permanent storage (SSD, HDD) for OS, files, and programs.', targetX: 498, targetY: 368, labelX: 638, labelY: 372, side: 'right' },
      { id: 'output', partId: 'output', label: 'Output Unit', description: 'Translates processed binary results back to human-readable text, audio, or visuals.', targetX: 552, targetY: 242, labelX: 638, labelY: 242, side: 'right' },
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
        const anchorX = isLeft ? lbl.labelX - 8 : lbl.labelX + 8;
        const dotX = isLeft ? lbl.labelX : lbl.labelX;
        const maxLeftW = Math.max(88, lbl.labelX - 10);
        const maxRightW = Math.max(88, 790 - lbl.labelX);
        const desiredW = Math.max(92, lbl.label.length * 6.1 + 18);
        const boxW = Math.min(isLeft ? maxLeftW : maxRightW, desiredW);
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
              y={lbl.labelY - 12.5}
              width={boxW}
              height={25}
              rx={7}
              fill={isActive ? '#641c32' : '#fffdf9'}
              stroke={isActive ? '#641c32' : '#c8bda9'}
              strokeWidth={isActive ? 1.6 : 1.1}
              filter="url(#td-soft-shadow)"
            />
            <text
              x={isLeft ? boxX + boxW - 9 : boxX + 9}
              y={lbl.labelY + 3.5}
              textAnchor={isLeft ? 'end' : 'start'}
              fontSize={desiredW > boxW + 4 ? '9.2' : '10.2'}
              fontWeight={isActive ? '700' : '600'}
              fill={isActive ? '#f5ebd7' : '#202b43'}
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            >
              {showLabels || isActive ? lbl.label : `#${idx + 1} (Tap to reveal)`}
            </text>
            <title>{anchorX ? lbl.label : ''}</title>
          </g>
        );
      })}
    </g>
  );
}

function BuiltinDiagramArt({
  id,
  vernierReadingMm,
  highlightPart,
}: {
  id: BuiltinDiagramId;
  vernierReadingMm: number;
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

          {/* Compass Rose tucked neatly in clear bottom-left ocean */}
          <g transform="translate(245 430)">
            <circle cx="0" cy="0" r="15" fill="#fffdf9" fillOpacity="0.92" stroke="#5a6575" strokeWidth="1" />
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
          {/* Depth rod extending to the right */}
          <rect id="depth_rod" x={jawZeroX + shift + 82} y="226" width={Math.max(40, 270 - shift * 0.45)} height="10" fill="#9aa6b5" stroke={hiStroke('depth_rod', '#334155')} strokeWidth={hi('depth_rod') || 1.5} />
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

interface TextbookDiagramStudioProps {
  language: OutputLanguage;
  initialPassageTopic?: string;
  initialPassageDetails?: string;
  onNavigateView?: (view: AppView) => void;
  onNotify?: (kind: 'ok' | 'error', message: string) => void;
}

export function TextbookDiagramStudio({
  language,
  initialPassageTopic = '',
  initialPassageDetails = '',
  onNavigateView,
  onNotify,
}: TextbookDiagramStudioProps) {
  const [category, setCategory] = useState<'all' | Exclude<TextbookDiagramCategory, 'other'>>('all');
  const [selectedBuiltin, setSelectedBuiltin] = useState<BuiltinDiagramId>('heart');
  const [customDiagram, setCustomDiagram] = useState<TextbookDiagramData | null>(null);
  const [viewingCustom, setViewingCustom] = useState(false);

  const [showLabels, setShowLabels] = useState(true);
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  const [vernierReadingMm, setVernierReadingMm] = useState(23.4);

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
      setCustomDiagram(normalized);
      setViewingCustom(true);
      setActiveLabelId(null);
      setShowLabels(true);
      onNotify?.('ok', `Drew labeled diagram for "${normalized.title}".`);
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
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] hover:border-[#641c32]/50 hover:text-[#641c32] disabled:opacity-40 cursor-pointer"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[46px] text-center font-mono text-[11px] font-bold tabular-nums text-[#202b43]">
          {Math.round(zoomLevel * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomDiagramAt(1 / 1.3)}
          disabled={zoomLevel <= MIN_ZOOM + 0.02}
          aria-label="Zoom out diagram"
          title="Zoom out"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] hover:border-[#641c32]/50 hover:text-[#641c32] disabled:opacity-40 cursor-pointer"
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] hover:border-[#641c32]/50 hover:text-[#641c32] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => panDiagramBy(0, -0.22)}
            aria-label="Move view up"
            title="Pan up"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] hover:border-[#641c32]/50 hover:text-[#641c32] cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => panDiagramBy(0, 0.22)}
            aria-label="Move view down"
            title="Pan down"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] hover:border-[#641c32]/50 hover:text-[#641c32] cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => panDiagramBy(0.22, 0)}
            aria-label="Move view right"
            title="Pan right"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule bg-sheet text-[#202b43] hover:border-[#641c32]/50 hover:text-[#641c32] cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {isViewModified && (
          <button
            type="button"
            onClick={resetDiagramView}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#641c32]/35 bg-[#f8efd6] px-2.5 text-[11px] font-semibold text-[#641c32] hover:bg-[#f2e4c2] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1 text-[11px] font-medium text-ink-muted md:inline-flex">
          <Move className="h-3 w-3 text-[#641c32]" />
          <span>Drag to move · Scroll or pinch to zoom</span>
        </span>
        {!fullscreen && (
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rule bg-sheet px-2.5 text-[11px] font-semibold text-[#202b43] hover:border-[#641c32]/50 hover:text-[#641c32] cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#641c32]" />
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
      } ${isPanning ? 'cursor-grabbing' : isViewModified ? 'cursor-grab' : 'cursor-grab'}`}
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
          highlightPart={activeLabel?.partId}
        />
      )}

      {/* Interactive Leader-Line Callout Labels */}
      <CalloutLayer
        labels={displayMeta.labels}
        showLabels={showLabels}
        activeLabelId={activeLabelId}
        onSelect={(id) => setActiveLabelId((prev) => (prev === id ? null : id))}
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
            <p className="text-xs font-semibold text-[#641c32]">
              All-Subject Textbook Diagram Studio (Study Topics Only) · {LANGUAGE_MAP[language].shortLabel}
            </p>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#202b43]">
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
                className="min-h-[30px] rounded-lg border border-rule bg-paper/70 px-2.5 py-1 text-[11px] font-semibold text-[#202b43] hover:border-[#641c32]/45 hover:text-[#641c32] disabled:opacity-60 cursor-pointer"
              >
                + {ex}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <label className="md:col-span-5 text-xs font-semibold text-[#202b43]">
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
              className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] px-3 py-2 text-sm font-normal text-[#202b43] focus:border-[#641c32] focus:outline-none"
            />
          </label>
          <label className="md:col-span-5 text-xs font-semibold text-[#202b43]">
            <span>Specific Labels or Context (Optional)</span>
            <input
              type="text"
              value={detailsInput}
              onChange={(e) => setDetailsInput(e.target.value)}
              placeholder="e.g. Include cortex, medulla, renal pelvis, ureter"
              className="mt-1.5 w-full rounded-xl border border-rule bg-[#fffdf9] px-3 py-2 text-sm font-normal text-[#202b43] focus:border-[#641c32] focus:outline-none"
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
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">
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
                    active ? 'bg-sheet text-[#641c32] shadow-xs' : 'text-ink-muted hover:text-[#202b43]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {customDiagram && (
            <button
              type="button"
              onClick={() => {
                setViewingCustom(true);
                setActiveLabelId(null);
              }}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold cursor-pointer ${
                viewingCustom
                  ? 'border-[#641c32] bg-[#f8efd6] text-[#641c32]'
                  : 'border-rule bg-paper text-[#202b43] hover:border-[#d4af61]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#641c32]" />
              <span>Custom: {customDiagram.title.slice(0, 26)}</span>
            </button>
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
                    ? 'border-[#641c32] bg-[#f8efd6] text-[#641c32]'
                    : 'border-rule bg-sheet text-[#202b43] hover:border-[#d4af61]'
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
            <p className="text-xs font-semibold text-[#641c32] uppercase tracking-wide">
              {viewingCustom && customDiagram
                ? `${customDiagram.subject.replace('economics_commerce', 'economics & commerce').replace('history_civics', 'history & civics').replace('_', ' ')} · Custom Generated Diagram`
                : `${activeBuiltin.category.replace('economics_commerce', 'economics & commerce').replace('history_civics', 'history & civics').replace('_', ' ')} · Textbook Reference Diagram`}
            </p>
            <h3 className="font-display mt-0.5 text-2xl font-bold text-[#202b43]">
              {displayMeta.title}
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-[#202b43]/75">{displayMeta.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLabels((s) => !s)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] hover:border-[#641c32]/50 cursor-pointer"
            >
              {showLabels ? <EyeOff className="h-3.5 w-3.5 text-[#641c32]" /> : <Eye className="h-3.5 w-3.5 text-[#641c32]" />}
              <span>{showLabels ? 'Hide Labels (Quiz)' : 'Show Labels'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-[#202b43] hover:border-[#641c32]/50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#641c32]" />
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

        {/* Interactive Vernier Callipers Slider */}
        {!viewingCustom && selectedBuiltin === 'vernier_callipers' && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#d4af61]/55 bg-[#faf2e3] px-4 py-3">
            <label className="flex-1 min-w-[200px] text-xs font-semibold text-[#202b43]">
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
              <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43]">
                MSR: <strong>{(vernierMsd / 10).toFixed(1)} cm</strong>
              </span>
              <span className="rounded-lg border border-rule bg-sheet px-2.5 py-1 text-[#202b43]">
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
        <div className="rounded-xl border border-[#d4af61]/45 bg-[#faf2e3]/70 px-4 py-3 text-sm">
          {activeLabel ? (
            <div>
              <p className="text-xs font-bold text-[#641c32] uppercase tracking-wide">
                Selected Part · {activeLabel.label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#202b43]">{activeLabel.description}</p>
            </div>
          ) : (
            <p className="text-xs text-[#202b43]/80">
              Tip: Click or tap any label on the diagram to highlight that part and inspect its exam function. Use <strong>Hide Labels (Quiz)</strong> to test yourself.
            </p>
          )}
        </div>

        {/* Exam Revision Key Points */}
        {displayMeta.keyPoints.length > 0 && (
          <div className="grid grid-cols-1 gap-3 border-t border-rule/80 pt-4 sm:grid-cols-3">
            {displayMeta.keyPoints.map((pt, idx) => (
              <div key={idx} className="rounded-xl border border-rule bg-paper/55 px-3.5 py-2.5">
                <p className="font-mono text-[11px] font-bold text-[#641c32]">Key Point 0{idx + 1}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#202b43]">{pt}</p>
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
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#641c32]">
                  Expanded Diagram View
                </p>
                <h3 className="font-display text-lg font-bold text-[#202b43] sm:text-xl">
                  {displayMeta.title}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLabels((s) => !s)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 text-xs font-semibold text-[#202b43] hover:border-[#641c32]/50 cursor-pointer"
                >
                  {showLabels ? <EyeOff className="h-3.5 w-3.5 text-[#641c32]" /> : <Eye className="h-3.5 w-3.5 text-[#641c32]" />}
                  <span>{showLabels ? 'Hide Labels' : 'Show Labels'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rule bg-paper px-3 text-xs font-semibold text-[#202b43] hover:border-[#641c32]/50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#641c32]" />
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
              <div className="rounded-xl border border-[#d4af61]/45 bg-[#faf2e3]/80 px-4 py-2 text-xs text-[#202b43]">
                <strong className="text-[#641c32]">{activeLabel.label}:</strong> {activeLabel.description}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
