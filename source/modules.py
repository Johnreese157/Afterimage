"""Runtime assembly order and dependency contracts for the offline bundle.

This is a build-time manifest, not a second runtime module registry. Eager
dependencies must precede their consumers. Deferred calls may form intentional
cycles; declaring them does not assert that their functions recurse at runtime.
"""
import re

MODULES = (
    'locale-data', 'locale-ja', 'locale',
    'curves', 'data', 'machining', 'workorders', 'state-access', 'size-adjustment',
    'bevel-adjustment', 'secondary-calibration', 'polishing', 'maintenance',
    'service', 'tracing', 'tracer-calibration', 'engine', 'session', 'practice',
    'diagrams', 'assessment', 'lcd', 'lcd-view', 'frame-view', 'demos', 'demos-advanced',
    'maintenance-demos', 'polishing-demos', 'demo-player', 'handling-view',
    'guidance', 'maintenance-view', 'maintenance-study', 'polishing-study',
    'tracing-view', 'storage', 'learning', 'learning-view', 'player-progress', 'save-manager', 'workspace', 'player-view', 'step-guide', 'step-guide-view', 'garden', 'garden-view', 'app', 'app-shell', 'credits', 'locale-ui',
)


# Each row is (owned LAB exports, eager module dependencies, other allowed
# module calls). Bootstrap LAB.identity is provided by the builder. Add-on demo
# modules intentionally extend demos without replacing its exported object.
_CONTRACTS = {
    'locale-data': ('localeCatalog', '', ''),
    'locale-ja': ('localeJapanese', '', ''),
    'locale': ('locale', 'locale-data locale-ja', ''),
    'curves': ('curves', '', ''),
    'data': ('data', 'curves', ''),
    'machining': ('machining', '', ''),
    'workorders': ('workorders', '', 'data'),
    'state-access': ('stateAccess', '', ''),
    'size-adjustment': ('sizeAdjustment', '', 'engine polishing'),
    'bevel-adjustment': ('bevelAdjustment', '', ''),
    'secondary-calibration': ('secondaryCalibration', '', 'machining'),
    'polishing': ('polishing', 'data', 'state-access workorders'),
    'maintenance': ('maintenance', 'secondary-calibration', 'state-access polishing service'),
    'service': ('service', '', 'state-access engine'),
    'tracing': ('tracing', '', 'engine maintenance'),
    'tracer-calibration': ('tracerCalibration', '', 'state-access maintenance tracing'),
    'engine': ('engine', 'state-access', 'assessment bevel-adjustment curves data machining maintenance polishing secondary-calibration service size-adjustment tracer-calibration tracing workorders'),
    'session': ('session', '', 'data engine maintenance polishing secondary-calibration tracer-calibration tracing workorders'),
    'practice': ('practice', '', 'engine machining tracing'),
    'diagrams': ('diagrams', 'engine', 'curves machining'),
    'assessment': ('assessment', '', 'engine machining'),
    'lcd': ('lcdNote lcd', '', 'bevel-adjustment engine maintenance polishing secondary-calibration size-adjustment'),
    'lcd-view': ('lcdView', 'lcd curves', 'machining'),
    'frame-view': ('frameView', '', 'curves data'),
    'demos': ('demos', '', ''),
    'demos-advanced': ('', 'engine demos', 'bevel-adjustment lcd locale size-adjustment'),
    'maintenance-demos': ('', 'engine maintenance demos secondary-calibration', ''),
    'polishing-demos': ('', 'engine polishing demos', ''),
    'demo-player': ('demoPlayer', 'session', 'demos polishing tracing'),
    'handling-view': ('handlingView', '', 'engine machining maintenance-view polishing size-adjustment tracing-view'),
    'guidance': ('guidance', '', 'engine maintenance secondary-calibration'),
    'maintenance-view': ('maintenanceView', 'maintenance handling-view', 'polishing secondary-calibration'),
    'maintenance-study': ('maintenanceStudy', 'maintenance maintenance-view', 'engine polishing secondary-calibration'),
    'polishing-study': ('polishingStudy', 'polishing', 'engine lcd'),
    'tracing-view': ('tracingView', '', 'assessment tracing'),
    'storage': ('storage', '', 'locale save-manager'),
    'learning': ('learning', '', 'locale data demos'),
    'learning-view': ('learningView', 'learning', 'locale data demos'),
    'player-progress': ('playerProgress', '', 'practice session learning'),
    'step-guide': ('stepGuide', '', ''),
    'step-guide-view': ('stepGuideView', 'locale step-guide', ''),
    'garden': ('garden', '', ''),
    'garden-view': ('gardenView', 'garden locale', ''),
    'player-view': ('playerView', 'locale', 'session learning-view'),
    'save-manager': ('saves', '', 'session player-progress storage'),
    'workspace': ('workspace', '', 'locale locale-ui'),
    # The composition root immediately creates views and performs its first
    # render: the full core/view set must exist, even when a particular panel is
    # hidden. Only the later shell notification is optional during this phase.
    'app': ('application', 'player-progress assessment bevel-adjustment curves data demo-player demos diagrams engine frame-view garden-view guidance handling-view lcd lcd-view locale machining maintenance maintenance-study polishing polishing-study practice secondary-calibration session size-adjustment tracer-calibration tracing tracing-view workorders workspace learning', 'app-shell locale-ui'),
    'app-shell': ('shell', 'app data demos engine locale player-progress player-view save-manager session storage step-guide step-guide-view learning learning-view', ''),
    'credits': ('', 'locale', ''),
    'locale-ui': ('localeView', 'locale', ''),
}


def module_contracts():
    """JSON-serializable records; calls include eager and deferred dependencies."""
    records = []
    if set(_CONTRACTS) != set(MODULES):
        raise ValueError('Runtime module contract inventory mismatch')
    for name in MODULES:
        exports, eager, deferred = (tuple(part.split()) for part in _CONTRACTS[name])
        records.append({'name': name, 'exports': exports, 'initialize': eager,
                        'calls': tuple(dict.fromkeys(eager + deferred))})
    return tuple(records)


def validate_module_contracts(names=None, contracts=None):
    """Fail before assembly on unknown dependencies, export collisions or bad order.

    Optional inputs support negative tests of the actual contract validator.
    Lazy call cycles are permitted; only eager initialization imposes ordering.
    """
    names = tuple(MODULES if names is None else names)
    if len(names) != len(set(names)):
        raise ValueError('Duplicate runtime module in modules.py')
    records = tuple(module_contracts() if contracts is None else contracts)
    if len(records) != len(names) or {row['name'] for row in records} != set(names):
        raise ValueError('Runtime module contract inventory mismatch')
    by_name = {row['name']: row for row in records}
    positions = {name: index for index, name in enumerate(names)}
    export_owners = {}
    for name in names:
        row = by_name[name]
        for key in ('exports', 'initialize', 'calls'):
            if len(row[key]) != len(set(row[key])):
                raise ValueError(f'Duplicate {key} entry for {name}')
        for export in row['exports']:
            if export == 'identity' or export in export_owners:
                raise ValueError(f'Duplicate or reserved LAB export: {export}')
            export_owners[export] = name
        for dependency in row['calls']:
            if dependency not in positions or dependency == name:
                raise ValueError(f'Invalid dependency: {name} -> {dependency}')
        for dependency in row['initialize']:
            if dependency not in row['calls']:
                raise ValueError(f'Undeclared initialization dependency: {name} -> {dependency}')
            if positions[dependency] >= positions[name]:
                raise ValueError(f'Initialization order: {name} requires {dependency} first')
    return names



def validate_source_dependencies(root, contracts=None):
    """Conservative check of direct LAB.export references (including aliases).

    This does not infer transitive calls or claim to parse arbitrary JavaScript.
    Eager order is checked separately by validate_module_contracts.
    """
    records = module_contracts() if contracts is None else contracts
    owners = {export: row['name'] for row in records for export in row['exports']}
    for row in records:
        source = (root / 'src' / (row['name'] + '.js')).read_text(encoding='utf-8')
        references = re.findall(r'\bLAB\.([A-Za-z_$][\w$]*)', source)
        used = {owners[key] for key in references if key in owners and owners[key] != row['name']}
        missing = used - set(row['calls'])
        if missing:
            raise ValueError('Undeclared direct dependency: ' + row['name'] + ' -> ' + ', '.join(sorted(missing)))


def module_names(root):
    validate_module_contracts()
    actual = {path.stem for path in (root / 'src').glob('*.js')}
    expected = set(MODULES)
    if actual != expected:
        raise ValueError('Runtime module inventory mismatch; missing: '
                         + ', '.join(sorted(expected - actual))
                         + '; unregistered: ' + ', '.join(sorted(actual - expected)))
    validate_source_dependencies(root)
    return MODULES
