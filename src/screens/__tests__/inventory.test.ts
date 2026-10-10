import fs from 'fs';
import path from 'path';

/**
 * STEP 9b — CATALOG, ITEM, FIND, SCAN, HISTORY, MOVEMENT, USERS.
 *
 * `design/pages/06-staff-inventory.html` owns screens 13–19 and 25–27;
 * renders: `design/renders/step9/13-*.png` … `27-*.png`. As with the other
 * screen suites these screens cannot be rendered in jest (store, theme,
 * lucide), so what is asserted here is what source can show: which permission
 * gates which affordance, which group a row belongs to, which state a frame
 * draws, and the frame each string comes from.
 */

const read = (f: string): string =>
  fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

/** Strip comments, so prose describing a rule cannot trip a `not` assertion. */
const code = (src: string): string =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

const catalog = read('CatalogScreen.tsx');
const sku = read('SkuDetailScreen.tsx');
const createSku = read('CreateSkuScreen.tsx');
const find = read('FindStockScreen.tsx');
const scan = read('FindScanScreen.tsx');
const history = read('HistoryScreen.tsx');
const move = read('MovementDetailScreen.tsx');
const users = read('UsersScreen.tsx');
const userDetail = read('UserDetailScreen.tsx');
const createUser = read('CreateUserScreen.tsx');
const shell = read('StockScreen.tsx');
const items = read('inventory/ItemCards.tsx');
const userCards = read('inventory/UserCards.tsx');
const strings = read('inventory/strings.ts');

describe('Catalog — `13 — List` and its states', () => {
  it('offers create to create_sku and request to request_catalog', () => {
    // `13 — List` gives a manager a FILLED plus; `13 — Empty, FM` gives a
    // request-only floor manager the tag disc. Branching on `create_sku`
    // twice — which the shell used to do — hid the request action entirely.
    expect(shell).toMatch(/if \(app\.can\('create_sku'\)\)/);
    expect(shell).toMatch(/else if \(app\.can\('request_catalog'\)\)/);
    expect(shell).toMatch(/icon: 'tag',\s*\n\s*label: s\.requestItem,/);
    expect(catalog).toMatch(/const canCreate = app\.can\('create_sku'\);/);
    expect(catalog).toMatch(/const canRequest = app\.can\('request_catalog'\);/);
    // And the request-only user still reaches the request form.
    expect(catalog).toMatch(/go\('CreateSku', \{mode: 'request'\}\)/);
  });

  it('filters All / Incoming / None and drops the row when there is nothing to filter', () => {
    expect(catalog).toMatch(/label: s\.filterAll, value: 'all'/);
    expect(catalog).toMatch(/label: s\.filterIncoming, value: 'incoming'/);
    expect(catalog).toMatch(/label: s\.filterNone, value: 'none'/);
    // `13 — Loading`, `13 — No match` and `13 — No internet` draw no filter.
    expect(catalog).toMatch(/if \(rows\.length === 0 && live\.busy\)/);
    expect(catalog).toMatch(/if \(rows\.length === 0 && live\.failed\)/);
    // The filter only reaches the list header, which is the populated state.
    expect(catalog).toMatch(/ListHeaderComponent=\{\s*\n\s*<View style=\{styles\.head\}>\s*\n\s*\{search\}\s*\n\s*\{filters\}/);
  });

  it('draws the card off the frame: 48 frame, name, barcode, INCOMING, on hand', () => {
    expect(items).toMatch(/<PhotoFrame size=\{48\} icon="package" \/>/);
    expect(items).toMatch(/<T v="h3" numberOfLines=\{2\}>\s*\{name\}/);
    expect(items).toMatch(/<Pill text=\{s\.filterIncoming\} tone="in" \/>/);
    expect(items).toMatch(/\{s\.onHandWord\}/);
    // No trailing arrow, and nothing opting out of one — the primitive has none
    // to opt out of. The card's press feedback is the affordance.
    expect(items).not.toMatch(/chevron/);
  });

  it('keeps its copy in the strings map, with no middle dot', () => {
    expect(strings).toMatch(/catalogSearch: 'Name or barcode'/);
    expect(strings).toMatch(/catalogEmptyTitle: 'No items yet'/);
    expect(strings).toMatch(/requestItem: 'Request item'/);
    expect(strings).not.toMatch(/[\u00b7]/);
  });
});

describe('Item detail — `14 — Item detail`', () => {
  it('puts the name, the code and per-box on the inverted header', () => {
    expect(sku).toMatch(/variant="inverted"/);
    expect(sku).toMatch(/tags=\{\[sku\.code, s\.perBox\(sku\.pack\)\]\}/);
    expect(sku).toMatch(/tagTones=\{\['outline', 'outline'\]\}/);
    expect(sku).toMatch(/sub=\{sku\.barcode\}/);
    expect(sku).toMatch(/trailing=\{`\$\{onHand\.toLocaleString\('en-IN'\)\} \$\{s\.onHandWord\}`\}/);
  });

  it('counts Available, Reserved and Incoming in one card', () => {
    expect(sku).toMatch(/label: s\.availableLabel/);
    expect(sku).toMatch(/label: s\.reservedLabel/);
    expect(sku).toMatch(/label: s\.incomingLabel/);
    // The shared card is the one `16 — Found` uses too.
    expect(sku).toMatch(/<CountCard/);
    expect(items).toMatch(/export const CountCard/);
  });

  it('lists On racks and History under their own titles with counts', () => {
    expect(sku).toMatch(/<SectionHeader row title=\{s\.onRacks\} meta=\{String\(holders\.length\)\} \/>/);
    expect(sku).toMatch(/<SectionHeader row title=\{s\.history\} \/>/);
    // `14 — Item detail` carries no rack pill on its own history rows: the
    // title is the rack, and the signed qty trails as the numeral.
    expect(sku).toMatch(/title=\{m\.rack \|\| m\.name\}/);
    expect(sku).toMatch(/qty=\{moveQtyLabel\(m\)\}/);
    expect(sku).not.toMatch(/rack=\{m\.rack\}/);
  });
});

describe('Create / edit / request item — `15 — *`', () => {
  it('names the mode in the child header and the CTA in the bar', () => {
    expect(createSku).toMatch(
      /const title = isRequest\s*\n\s*\? s\.requestItemTitle\s*\n\s*: isEdit\s*\n\s*\? s\.editItemTitle\s*\n\s*: s\.createItemTitle;/,
    );
    expect(createSku).toMatch(/title=\{title\}/);
    expect(createSku).toMatch(
      /label=\{isRequest \? s\.sendRequest : isEdit \? s\.saveItem : s\.createItem\}/,
    );
    // The CTA is in the BottomBar, never in the header — and the BottomBar is in
    // `Screen`'s `footer` slot, so it is fixed rather than sitting in the scroll
    // under the photo block with its hairline cutting that block's bottom border.
    expect(createSku).toMatch(/<BottomBar>/);
    expect(createSku).toMatch(/<Screen keyboard bodyBottom=\{space\.x0\} footer=\{actionBar\}/);
    expect(createSku.match(/<BottomBar>/g)).toHaveLength(1);
  });

  it('shows the manager banner and drops the photo block in request mode', () => {
    expect(createSku).toMatch(/s\.goesTo\(s\.yourManager\)/);
    expect(createSku).toMatch(/const showPhoto = !isRequest && !isEdit;/);
    expect(createSku).toMatch(/\{isRequest \? \(/);
  });

  it('keeps the same store actions and the same permission gates', () => {
    expect(createSku).toMatch(/app\.requestCatalogItem\(\{/);
    expect(createSku).toMatch(/app\.updateSku\(\{/);
    expect(createSku).toMatch(/app\.addSku\(\{/);
    expect(createSku).toMatch(/isRequest && !app\.can\('request_catalog'\) && !app\.can\('create_sku'\)/);
    expect(createSku).toMatch(/isEdit && !app\.can\('edit_sku'\)/);
    expect(createSku).toMatch(/go\('FindScan', \{fill: 'CreateSku'\}\)/);
  });
});

describe('Find — the five `16 — *` frames', () => {
  it('draws one empty state per frame, off the query and the stock', () => {
    // `16 — Start`: nothing typed. Round 3 #8: the catalog lists every
    // item; the Start prompt (with its `Scan box` pill) shows only when the
    // catalog itself is empty.
    expect(find).toMatch(/catalog\.length === 0 \? \(\s*\n\s*<EmptyState/);
    expect(find).toMatch(/title=\{s\.findStartTitle\}/);
    expect(find).toMatch(/label: s\.searchScan, onPress: \(\) => go\('FindScan', \{\}\)/);
    // Empty query otherwise lists the catalog in Stock In rows.
    expect(find).toMatch(/\{!q \? \(\s*\n\s*startBody/);
    expect(find).toMatch(/onPress=\{\(\) => setQuery\(sku\.barcode\)\}/);
    // `16 — Not in catalog`: typed, no match — and its glyph is RED, which is
    // the one ink glyph in the group that is not ink.
    expect(find).toMatch(/icon="circle-x"/);
    expect(find).toMatch(/iconTone="bad"/);
    expect(find).toMatch(/title=\{s\.notInCatalogTitle\}/);
    // `16 — On no rack`: matched, nothing on hand and nothing incoming.
    expect(find).toMatch(/const onNoRack = onHand === 0 && incoming === 0;/);
    expect(find).toMatch(/title=\{s\.onNoRackTitle\}/);
    // `16 — Arriving`: open inward sheets still carrying a pending line.
    expect(find).toMatch(/l\.skuCode === found\.code && l\.status === 'pending'/);
    expect(find).toMatch(/<SectionHeader row title=\{s\.arriving\} meta=\{String\(arriving\.length\)\} \/>/);
  });

  it('keeps one mounted search field across query states', () => {
    // Round 3 #7: the old code returned a different tree per state
    // (emptyBody vs the result ScrollView), so the first keystroke unmounted
    // the TextInput and dismissed the keyboard. One ScrollView, header and
    // search always mounted, body switches inline.
    expect(find).toMatch(/ONE layout for every query state/);
    expect(find).toMatch(/\{head\}\s*\n\s*\{!q \? \(/);
    expect(find).toMatch(/const search = useMemo\(/);
    expect(find).toMatch(/<SearchField\s*\n\s*value=\{query\}/);
  });

  it('opens the count card only when the item is on a rack', () => {
    expect(find).toMatch(/\{locs\.length === 0 \? \(\s*\n\s*<SkuListCard/);
    expect(find).toMatch(/<CountCard/);
    expect(find).toMatch(/<RackLocationCard/);
  });

  it('gives Find no header disc — every `16` frame has an empty button group', () => {
    expect(shell).toMatch(/Find gets NO header disc at all/);
    expect(shell).not.toMatch(/tab === 'find'\) \{\s*\n\s*actions\.push/);
    // The scan affordance is the search field's glyph plus the Start pill.
    expect(find).toMatch(/onScan=\{\(\) => go\('FindScan', \{\}\)\}/);
  });

  it('keeps the find_stock gate', () => {
    expect(find).toMatch(/if \(!app\.can\('find_stock'\)\)/);
  });
});

describe('Scan — the two `17 — *` frames', () => {
  it('draws camera and camera-off, and nothing else', () => {
    // The gun is gone: no preference read, no two-up, no GunPlate.
    expect(scan).not.toMatch(/gun|Gun|hardware|ingress|useScanSource/);
    expect(scan).toMatch(/<FinderPlate/);
    expect(scan).toMatch(/<CameraOffCard/);
    expect(scan).not.toMatch(/<Segmented/);
    expect(scan).not.toMatch(/footer=\{sourceBar\}/);
    expect(scan.match(/<BottomBar>/g) || []).toHaveLength(0);
  });

  it('routes a read back to Find, or into the form when it was opened to fill one', () => {
    expect(scan).toMatch(/go\('Stock', \{tab: 'find', q: value\}\)/);
    // Round 4: CreateSku is a root-stack sibling, so the fill is one `go`
    // like any other — the nested `navigate({name, params, merge})` is gone.
    expect(scan).toMatch(/go\('CreateSku', \{barcode: value\}\)/);
    expect(code(scan)).not.toMatch(/merge:/);
  });
});

describe('History — `18 — List` and its states', () => {
  it('filters All / In / Out / Adjust', () => {
    expect(history).toMatch(/label: s\.filterAll, value: 'all'/);
    expect(history).toMatch(/label: s\.filterIn, value: 'in'/);
    expect(history).toMatch(/label: s\.filterOut, value: 'out'/);
    expect(history).toMatch(/label: s\.filterAdjust, value: 'adjust'/);
    expect(history).toMatch(/type Filter = 'all' \| 'in' \| 'out' \| 'adjust';/);
  });

  it('titles a group Today or Yesterday and dates it on the right', () => {
    expect(history).toMatch(/const title = dayTitle\(section\.day\);/);
    expect(history).toMatch(/meta=\{title === section\.day \? undefined : section\.day\}/);
    expect(history).toMatch(/if \(day === today\) return s\.today;/);
    expect(history).toMatch(/return day === stampOf\(y\) \? s\.yesterday : day;/);
  });

  it('keeps the row as name, actor, time, rack, direction tag and trailing signed qty', () => {
    expect(history).toMatch(/title=\{m\.name\}/);
    expect(history).toMatch(/caption=\{s\.actorTime\(m\.actor, m\.time\)\}/);
    expect(history).toMatch(/rack=\{m\.rack\}/);
    expect(history).toMatch(/qty=\{moveQtyLabel\(m\)\}/);
  });

  it('keeps the infinite scroll, its footer and the searching caption', () => {
    expect(history).toMatch(/app\.hasMoreHistory && !app\.loadingMore/);
    expect(history).toMatch(/app\.loadMoreMovements\(\)/);
    expect(history).toMatch(/\{s\.loadingMore\}/);
    expect(history).toMatch(/\{s\.searchingLoaded\}/);
  });

  it('keeps the view_history gate', () => {
    expect(history).toMatch(/if \(!app\.can\('view_history'\)\)/);
  });
});

describe('Movement — `19 — Adjust` and `19 — Stock in`', () => {
  it('puts the signed quantity in the title, with the type and rack as tags', () => {
    expect(move).toMatch(/title=\{`\$\{qty\} \$\{m\.name\}`\}/);
    expect(move).toMatch(/tags=\{\[type, m\.rack\]\}/);
    expect(move).toMatch(/tagTones=\{\[tone, 'outline'\]\}/);
    expect(move).toMatch(/trailing=\{`\$\{m\.after\.toLocaleString\('en-IN'\)\} \$\{s\.units\}`\}/);
  });

  it('shows Before and After, and the reason only for an adjustment', () => {
    expect(move).toMatch(/label: s\.before, value: m\.before/);
    expect(move).toMatch(/label: s\.after, value: m\.after/);
    expect(move).toMatch(/const reason =/);
    expect(move).toMatch(/\{reason \? \(/);
    // The sheet card is absent on an adjustment, which has no sheet.
    expect(move).toMatch(/\{sheet \? \(/);
  });
});

describe('Users — `25 — Users` and its states', () => {
  it('groups the people by role, under a title carrying that role\'s count', () => {
    expect(users).toMatch(/const inGroup = \(u: User, g: Group\) =>/);
    expect(users).toMatch(/title: g\.label, meta: String\(data\.length\), data/);
    expect(users).toMatch(
      /<SectionHeader row title=\{section\.title\} meta=\{section\.meta\} \/>/,
    );
    // The three buckets are the frame's own: Pickers, Floor, Managers.
    expect(users).toMatch(/label: s\.rolePickers/);
    expect(users).toMatch(/label: s\.roleFloor/);
    expect(users).toMatch(/label: s\.roleManagers/);
  });

  it('rows a person off the sheet they are working, else their role', () => {
    expect(users).toMatch(/caption=\{sheet \?\? ROLE_LABEL\[item\.template\]\}/);
    expect(userCards).toMatch(/if \(!active\) return \{text: s\.off, tone: 'neutral'\};/);
    expect(userCards).toMatch(
      /return sheet \? \{text: s\.busy, tone: 'neutral'\} : \{text: s\.free, tone: 'ok'\};/,
    );
  });

  it('draws a disabled account at 60 %', () => {
    expect(users).toMatch(/dimmed: \{opacity: 0\.6\}/);
    expect(users).toMatch(
      /<View style=\{item\.active \? undefined : styles\.dimmed\}>/,
    );
  });

  it('offers the create pill only to a user who may manage users', () => {
    expect(users).toMatch(/const allowed = app\.can\('manage_users'\);/);
    expect(users).toMatch(/allowed\s*\?\s*\[\{icon: 'user-plus', label: s\.addUser/);
    expect(users).toMatch(/if \(!allowed\)/);
  });
});

describe('User detail — `26 — User detail`', () => {
  it('disables every tick for an admin, and says why on the header', () => {
    expect(userDetail).toMatch(
      /const lockedFor = \(key: Permission\) =>\s*\n\s*u\.template === 'Admin' \|\| \(u\.id === app\.me\?\.id && key === 'manage_users'\);/,
    );
    expect(userDetail).toMatch(/locked: lockedFor\(r\.key\) \|\| permBusy,/);
    // The switch really is disabled, not just visually dimmed.
    expect(userCards).toMatch(
      /<Toggle value=\{r\.on\} onChange=\{r\.onToggle\} disabled=\{r\.locked\} label=\{r\.label\} \/>/,
    );
    // And the toggle refuses the call even if it is somehow invoked.
    expect(userDetail).toMatch(/if \(permBusy \|\| lockedFor\(key\)\) return;/);
  });

  it('offers the four template chips, then one card per permission group', () => {
    expect(userDetail).toMatch(
      /const TEMPS: RoleTemplate\[\] = \['Picker', 'FloorManager', 'Manager', 'Admin'\];/,
    );
    expect(userDetail).toMatch(/title: s\.sheets,/);
    expect(userDetail).toMatch(/title: s\.racksAndItems,/);
    expect(userDetail).toMatch(/title: s\.admin,/);
    expect(userDetail).toMatch(/<PermissionCard/);
  });

  it('keeps every store action the screen had', () => {
    expect(userDetail).toMatch(/app\.togglePerm\(u\.id, key\)/);
    expect(userDetail).toMatch(/app\.applyTemplate\(u\.id, t\)/);
    expect(userDetail).toMatch(/app\.setUserActive\(u\.id, !u\.active\)/);
    expect(userDetail).toMatch(/app\.resetPassword\(u\.id, password\)/);
  });

  it('opens the reset sheet from the key disc and keeps the 6-character helper', () => {
    expect(userDetail).toMatch(/icon: 'key-round',\s*\n\s*label: s\.resetPassword,/);
    expect(userDetail).toMatch(/helper=\{s\.passwordHint\}/);
    expect(strings).toMatch(/passwordHint: 'At least 6 characters'/);
  });
});

describe('New user — `27 — New user`', () => {
  it('names, email and a temporary password, with the regenerate disc', () => {
    expect(createUser).toMatch(/label=\{s\.name\}/);
    expect(createUser).toMatch(/label=\{s\.email\}/);
    expect(createUser).toMatch(/label=\{s\.tempPassword\}/);
    expect(createUser).toMatch(/name="refresh-cw"/);
  });

  it('offers the frame\'s three roles, without Admin', () => {
    expect(createUser).toMatch(
      /const TEMPS: RoleTemplate\[\] = \['Picker', 'FloorManager', 'Manager'\];/,
    );
    expect(createUser).not.toMatch(/'Admin'/);
  });

  it('keeps addUser and puts the busy CTA in the bar', () => {
    expect(createUser).toMatch(/app\.addUser\(name, email, password, template\)/);
    expect(createUser).toMatch(
      /<PrimaryButton label=\{s\.createUser\} onPress=\{save\} busy=\{busy\} \/>/,
    );
  });
});

describe('shared quantity state', () => {
  it('is red at nothing, amber under a quarter, green otherwise', () => {
    expect(items).toMatch(
      /available <= 0 \? 'bad' : available \* 4 < onHand \? 'warn' : 'ok'/,
    );
    // The word always travels with the number, so hue is never the only signal.
    expect(items).toMatch(/\{s\.availableWord\}/);
    expect(items).toMatch(/\{s\.onHandWord\}/);
  });
});