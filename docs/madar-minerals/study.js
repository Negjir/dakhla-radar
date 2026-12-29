// The study: what each program does, what this application covers, what it does not. Last two: page here, source.
const STUDY = [
  { g: 'Geology and modelling', p: [
    ['Leapfrog Geo', 'Seequent', 'Builds 3D geological surfaces directly from drillhole data and updates them when new data arrives.', '3D view of holes, grades and blocks, with sections, and exports that modelling programs can read.', 'Implicit modelling of veins and faults as smooth surfaces.', 'model', 'https://www.seequent.com/products-solutions/leapfrog-geo'],
    ['Datamine Studio RM', 'Constellation Software', 'Estimates grade in blocks with several methods, including nearest neighbour, inverse distance and kriging.', 'Those three methods, a top cut, assay statistics, a variogram with a fitted model and grade-tonnage curves.', 'Multi-element kriging and separate variograms by direction.', 'model', 'https://docs.dataminesoftware.com/StudioRM/Latest/Process_Help_XML/estima.htm'],
    ['Micromine Origin and Beyond', 'Weir', 'Combines exploration, drillhole validation, modelling, mine design and scheduling.', 'CSV import with validation, and checks for overlapping or missing intervals in each hole.', 'Machine-learning modelling and underground design.', 'qc', 'https://g2.com/products/micromine-micromine/discuss'],
  ] },
  { g: 'Design and planning', p: [
    ['Maptek Vulcan', 'Maptek', 'Block models, open pit design, tonnage and grade reports, and grade control.', 'Highest-value open pit, strip ratio, bench tonnages and sensitivity to the gold price.', 'Ramp and road design, and blast design.', 'model', 'https://maptek.com/vulcan'],
    ['Deswik', 'Sandvik', 'Gantt scheduling and comparison of actual work with the plan.', 'A Gantt schedule whose progress comes from recorded metres, tonnes and grams, and a yearly schedule for the optimised pit.', 'Automatic resource levelling across long-term plans.', 'gantt', 'https://deswik.com/?p=39'],
    ['GEOVIA Surpac', 'Dassault Systèmes', 'Drillhole data, geostatistics, volumes and tonnages, and mine design.', 'Holes with azimuth and dip, UTM coordinates, volumes and tonnages.', 'Topographic surveys and drone point clouds.', 'model', 'https://www.3ds.com/GEOVIA/Surpac'],
  ] },
  { g: 'Trucks and equipment', p: [
    ['Modular DISPATCH', 'Komatsu', 'Assigns trucks to shovels in real time to cut waiting.', 'Share of time spent waiting, and the number of trucks each loading machine can serve.', 'Live dispatching, which needs GPS units and a network in the trucks.', 'fleet', 'https://www.komatsu.com/en-us/technology/smart-mining/loading-and-haulage/dispatch'],
    ['Cat MineStar Fleet', 'Caterpillar', 'Tracks cycle time, payload and material, and warns when a load goes to the wrong place.', 'Cycle time, payload against rated capacity, and ore kept apart from waste.', 'Automatic position of each machine.', 'fleet', 'https://www.cat.com/en_CA/by-industry/mining/surface-mining/surface-technology/fleet.html'],
    ['Wenco', 'Hitachi Construction Machinery', 'Shows availability, cycle time and payload compliance on dashboards.', 'Availability of each truck over 30 days, taken from work orders.', 'Direct readings from machine sensors.', 'fleet', 'https://www.wencomine.com/our-solutions/mining-fleet-management'],
    ['Hexagon OP Pro', 'Hexagon', 'Combines fleet management with collision avoidance and operator fatigue monitoring.', 'Safety reports followed to closure, and expiry dates of operator licences.', 'Collision and fatigue systems, which are fitted in the cab.', 'safety', 'https://hexagon.com/products/hexagon-op-pro'],
  ] },
  { g: 'Laboratory and samples', p: [
    ['CCLAS', 'Datamine', 'Registers and labels samples, follows them to the report and connects laboratory instruments.', 'Dispatch batch, certificate number and dispatch date, with an alert when results are late.', 'Direct connection to balances and analysers.', 'samples', 'https://www.dataminesoftware.com/cclas-laboratory-information-management-system/'],
    ['acQuire GIM Suite', 'acQuire', 'A geological database that checks for overlaps and gaps and monitors assay quality.', 'Control of standards, blanks and duplicates. Rejected batches can be left out of the model.', 'Offline work in the field.', 'qc', 'https://www.acquire.com.au/newsroom/streamlined-data-collection-from-pit-to-sample-submission'],
  ] },
  { g: 'Processing', p: [
    ['METSIM', 'Metsim International', 'Calculates mass and energy balances for each unit in a plant, including gold leaching and heaps.', 'A gold circuit: gravity, leaching in tanks in series, then recovery from solution.', 'Energy balance, detailed chemistry and equipment sizing.', 'plantsim', 'https://metsim.com/'],
    ['HSC Chemistry', 'Metso', 'Plant simulation, reconciliation of measurements with a mass balance, and a thermochemical database.', 'The actual gold balance of each run: in, out, tailings and the unexplained difference.', 'Thermodynamic calculations and the compound database.', 'plantsim', 'https://www.metso.com/portfolio/hsc-chemistry/'],
    ['AVEVA PI System', 'AVEVA', 'Collects sensor readings in real time and records an event when a limit is passed.', 'Readings for each measuring point, with trends, limits and alerts.', 'Automatic capture from sensors. Readings are typed in or imported here.', 'trend', 'https://aveva.com/en/products/aveva-pi-server'],
  ] },
  { g: 'Management and maps', p: [
    ['SAP', 'SAP', 'Brings finance, purchasing, stock, people and sales into one system.', 'Purchase requests, people, spend by cost centre, and cost per metre, tonne and gram.', 'Statutory accounting, tax and payroll.', 'money', 'https://learning.sap.com/courses/introducing-the-mining-industry/explaining-how-sap-creates-value-for-the-mining-industry'],
    ['IBM Maximo', 'IBM', 'Work orders, preventive maintenance, spare parts and reorder levels.', 'Work orders linked to machines and parts, with stock that updates itself.', 'Failure prediction.', 'work', 'https://www.ibm.com/products/ibm-maximo-asset-performance-management'],
    ['ArcGIS', 'Esri', 'Tenure and land maps, field data collection and dashboards.', 'Licences and holes on a map, coloured by grade, with the surface calculated from each boundary.', 'Satellite imagery and spatial analysis.', 'map', 'https://www.esri.com/en-us/industries/blog/articles/from-pit-to-port'],
    ['QGIS', 'Free and open source', 'Free mapping, with a plugin that shows drillhole traces and sections.', 'Boundaries and holes exchanged with QGIS as GeoJSON, both ways.', 'Public geological and geophysical layers. Open them in QGIS itself.', 'map', 'https://plugins.qgis.org/plugins/geoscience'],
  ] },
];
