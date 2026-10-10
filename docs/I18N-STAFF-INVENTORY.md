# Staff i18n inventory (T3, partial)

This records source literals inspected in the files changed in this pass. **The full owned-screen inventory and migration are not complete.** `MOVED` means the UI now reads the registry; `remaining` means a literal or constraint still requires work. Data identifiers, icon names, route names, test IDs and style strings are not user-facing copy.

| File · symbol | Original literal | New key | Status |
| --- | --- | --- | --- |
| `MoreScreen.tsx` · moreStrings.title | More | settingsMore | MOVED |
| `MoreScreen.tsx` · moreStrings.users | Users | usersTitle | MOVED |
| `MoreScreen.tsx` · moreStrings.labels | Labels | racksLabelsTitle | MOVED |
| `MoreScreen.tsx` · moreStrings.settings | Settings | settingsTitle | MOVED |
| `MoreScreen.tsx` · moreStrings.notifications | Notifications | settingsNotifications | MOVED |
| `MoreScreen.tsx` · moreStrings.gallery | Design gallery | settingsGallery | MOVED |
| `HomeScreen.tsx` · header.actions | Search | homeSearch | MOVED |
| `HomeScreen.tsx` · flowBlock.action | Open | homeOpen | MOVED |
| `home/strings.ts` · title | Home | homeTitle | MOVED |
| `home/strings.ts` · greetingMorning | Good morning | homeMorning | MOVED |
| `home/strings.ts` · greetingAfternoon | Good afternoon | homeAfternoon | MOVED |
| `home/strings.ts` · greetingEvening | Good evening | homeEvening | MOVED |
| `home/strings.ts` · live | Live | live | MOVED |
| `home/strings.ts` · syncing | Syncing | syncing | MOVED |
| `home/strings.ts` · synced | Synced | synced | MOVED |
| `home/strings.ts` · tapToRetry | Offline, tap to retry | homeOfflineRetry | MOVED |
| `home/strings.ts` · stockIn | Stock In | homeStockIn | MOVED |
| `home/strings.ts` · stockOut | Stock Out | homeStockOut | MOVED |
| `home/strings.ts` · needsAttention | Needs attention | homeNeedsAttention | MOVED |
| `home/strings.ts` · today | Today | today | MOVED |
| `home/strings.ts` · racks | Racks | homeRacks | MOVED |
| `home/strings.ts` · racksUnit | racks | homeRacksUnit | MOVED |
| `home/strings.ts` · onHand | On hand | homeOnHand | MOVED |
| `home/strings.ts` · moved | Moved | homeMoved | MOVED |
| `home/strings.ts` · units | units | units | MOVED |
| `home/strings.ts` · incoming | Incoming | homeIncoming | MOVED |
| `home/strings.ts` · reserved | Reserved | homeReserved | MOVED |
| `home/strings.ts` · recentSheets | Recent sheets | homeRecentSheets | MOVED |
| `home/strings.ts` · problems | Problems | homeProblems | MOVED |
| `home/strings.ts` · oldest | Oldest | homeOldest | MOVED |
| `home/strings.ts` · itemRequests | Item requests | homeItemRequests | MOVED |
| `home/strings.ts` · atDesk | At desk | homeAtDesk | MOVED |
| `home/strings.ts` · waiting | Waiting | homeWaiting | MOVED |
| `home/strings.ts` · needPicker | Need picker | homeNeedPicker | MOVED |
| `home/strings.ts` · noRacksYet | No racks yet | homeNoRacksYet | MOVED |
| `home/strings.ts` · createRack | Create rack | homeCreateRack | MOVED |
| `home/strings.ts` · lines | line / lines | homeLineOne / homeLinePlural | MOVED |
| `home/data.ts` · sheetTags | IN / OUT | homeTagIn / homeTagOut | MOVED |
| `home/data.ts` · statusWord | In progress / At desk / Assigned / Done / Cancelled / Needs picker / Draft | homeStatusInProgress / homeAtDesk / homeStatusAssigned / homeStatusDone / homeStatusCancelled / homeNeedPicker / homeStatusDraft | MOVED |
| `home/data.ts` · buildAttention | Waiting {n} min | homeWaitingFmt | MOVED |
| `RacksScreen.tsx` · zoneTitle | Zone {name} / No zone | racksZoneFmt / racksNoZone | MOVED |
| `RacksScreen.tsx` · search | Rack code | racksSearch | MOVED |
| `RacksScreen.tsx` · offline | Synced {clock} / Not synced yet / No internet | invSyncedFmt / notSynced / noInternet | MOVED |
| `RacksScreen.tsx` · empty state | No racks match / No racks yet / Try another code, zone or note. / Create rack | racksNoMatchTitle / racksEmptyTitle / racksNoMatchBody / racksEmptyAction | MOVED |
| `RacksScreen.tsx` · section heading | {n} racks | racksZoneCountFmt | MOVED |
| `SettingsScreen.tsx` · title and rows | SETTINGS / Scanning / Camera / ON / Display / Godown / People | settingsTitle / settingsScanning / settingsCamera / settingsOn / settingsDisplay / settingsGodown / settingsPeople | MOVED (pre-existing) |
| `SettingsScreen.tsx` · save and confirmation | Godown name saved. / Sign out? / You will need your email and password to sign back in. | settingsGodownSaved / settingsSignOutTitle / settingsSignOutBody | MOVED (pre-existing) |
| `NotificationsScreen.tsx` · card title/body | notification title/body columns | renderNotification(kind, params, currentLang()) | MOVED (pre-existing) |
| `NotificationsScreen.tsx` · stampOf | English day/time via `stamp()` | Intl device locale, `latn` numbering | MOVED |
| `LoginScreen.tsx` · login UI | Sign in / brand / email / password / banner / footer / accessibility | auth keys via useStrings | MOVED (pre-existing) |
| `stock/StockBody.tsx` · StockHeader/StockBody | Stock In / Stock Out / More / Options / Keep draft / Cancel draft / Needs picker / Draft / Point at a barcode / Paused | stockIn / stockOut / stockMore / stockOverflowTitle / stockKeepDraft / stockCancelDraft / stockNeedsPicker / stockDraftTag / stockPointAtBarcode / stockPaused | MOVED |
| `stock/StockInScreen.tsx` · header/bar/scan/lines | Stock In / Not allowed / You cannot create sheets. / Leave / Assign {name} / Done / Search catalog / Lines / Add item / That's a rack label. Scan a box. | stockIn / stockNotAllowed / stockNoSheets / stockLeave / stockAssignFmt / stockDone / stockSearch / stockLines / stockAddItem / stockRackLabelIn | MOVED |
| `stock/StockOutScreen.tsx` · header/bar/scan/lines | Stock Out / Not allowed / You cannot create sheets. / Done / Never received / Search catalog / Lines / Add item / That's a rack label. Scan an item. | stockOut / stockNotAllowed / stockNoSheets / stockDone / stockNeverReceived / stockSearch / stockLines / stockAddItem / stockRackLabelOut | MOVED |
| `stock/StockSheets.tsx` · draft/close sheets | Draft found / {n} lines, {units} units / Continue {number} / Start new / Close {number} / Reserved / units / Keep draft / Release {units} units | stockDraftFound / stockDraftBodyFmt or stockLinesMetaOneFmt / stockContinueFmt / stockStartNew / stockCloseTitleFmt / stockReserved / units / stockKeepDraft / stockReleaseFmt | MOVED |
| `stock/RackPickerPanel.tsx` · rack tile | Not on any rack / All reserved / All {n} units are already reserved on {sheets}. / Take from / Rack {code}, {avail} available / Reserved / Incoming / Reserved on {number} / {n} on hand / available | stockNotOnAnyRack / stockAllReserved / stockAllReservedFmt / stockTakeFrom / stockRackAvailFmt / stockReserved / racksIncoming / stockReservedOnFmt / stockOnHandFmt / invAvailableWord | MOVED |
| `stock/InLineEditor.tsx` · line editor | Rack / No racks match. / units / Update to {units} / Add {units} → {rack} / Merged / Now {n} on this line | stockRack / stockNoRacks / units / stockUpdateToFmt / stockAddLineFmt / stockMergedTitle / stockMergedNowFmt | MOVED |
| `stock/OutLineEditor.tsx` · reserve editor | available / Max {n} here / Reserved now / Pick another rack / units / Reserve {units} | invAvailableWord / stockMaxHereFmt / stockReservedNow / stockPickAnother / units / stockReserveFmt | MOVED |
| `stock/StockStates.tsx` · states | Scan again / Requested / Sheet ready / {n} lines, {units} units | stockScanAgain / stockRequested / stockSheetReady / stockLinesMetaFmt or stockLinesMetaOneFmt | MOVED |
| `stock/StockPieces.tsx` · chips/refusal/row | Free pickers / New barcode / Create item / Request item / Add another item / or scan the next barcode | stockFreePickers / stockNewBarcode / stockCreateItem / stockRequestItem / stockAddAnother / stockAddAnotherHint | MOVED |
| `stock/AddItemsSheet.tsx` · catalog sheet | Add items / Onto {meta} / Search catalog | stockAddItemsTitle / stockOntoSheetFmt / stockSearch | MOVED |
| `stock/useStockIn.ts` · feedback | That sheet is not an open inward sheet. / Not added / Added {units} × {name} to {rack} · {number} / Not created / Remove line? / {name} comes off this sheet. / Remove / Cancel / Not removed / Not opened / {number} is open. Assign a picker. / Draft saved as {number}. Finish it from Sheets. | stockNotInSheet / stockNotAdded / stockAddedFmt / stockNotCreated / stockRemoveTitle / stockRemoveLineFmt / stockRemove / cancel / stockNotRemoved / stockNotOpened / stockIsOpenFmt / stockDraftKeptFmt | MOVED |
| `stock/useStockOut.ts` · feedback | That sheet is not an open outward sheet. / Reserved {units} × {name} on {rack} · {number} / Not created / Remove line? / Not opened / Draft cancelled / Not cancelled / Draft saved as {number}. Finish it from Sheets. | stockNotOutSheet / stockReservedSpokenFmt / stockNotCreated / stockRemoveTitle / stockNotOpened / stockDraftCancelled / stockNotCancelled / stockDraftKeptFmt | MOVED |
| `stock/flows.ts` · merged spoken feedback | · now {n} on this line | stockNowOnLineFmt | MOVED |
| `stock/shared.tsx` · gauge | Empty / Low / Half / High / Full | fillEmpty / fillLow / fillHalf / fillHigh / fillFull | MOVED |
| `StockScreen.tsx` · sub-tabs/header actions | Racks / Catalog / Find / History / Live / Syncing… / Offline, tap to retry / Labels / New rack / New item / Request item | stockSubRacks / stockSubCatalog / stockSubFind / stockSubHistory / live / syncing / homeOfflineRetry / stockPrintLabels / stockNewRack / stockNewItem / stockRequestItem | MOVED |
| `sheet/SheetLines.tsx` · line row | Counted / Moved to / Pending / Done / Problem / Cancelled / units | sheetCounted / sheetMovedTo / sheetLinePending / sheetLineDone / sheetLineProblem / sheetLineCancelled / units | MOVED |
| `sheet/SheetActions.tsx` · bar/banner | Continue / Add lines / Assign picker / Reassign / Take back / Cancel / Received / Cannot cancel / units | sheetContinue / sheetAddLines / sheetAssignPicker / sheetReassign / sheetTakeBack / sheetCancel / sheetReceived / sheetCannotCancel / units | MOVED |
| `sheet/SheetSheets.tsx` · assignment/cancel | Assign {n} / No pickers yet / Assign {name} / FREE / BUSY / Cancel {n} / Reason / What went wrong? / Required / Releases / Keep / Cancel sheet | sheetAssignTitleFmt / sheetNoPickers / sheetAssignCtaFmt / sheetFreeTag / sheetBusyTag / sheetCancelTitleFmt / sheetReason / sheetReasonPlaceholder / sheetRequired / sheetReleases / sheetKeep / sheetCancelSheet | MOVED |
| `sheet/SheetDetailScreen.tsx` · header/body | Sheet not found / It is not visible to you, or it was never created. / picked / since / IN / OUT / More / Lines / No lines yet / Problems / Problem / Timeline / issue kind | sheetNotFoundTitle / sheetNotFoundBody / sheetPicked / sheetSince / stockInTag / stockOutTag / stockMore / sheetLines / sheetNoLines / sheetProblems / sheetProblemTag / sheetTimeline / inboxKind* | MOVED |
| `sheet/shared.tsx` · status/timeline | Draft / Needs picker / Assigned / In progress / At desk / Done / Cancelled / all event sentences / generic picker, item and rack | status* / sheetEv* | MOVED |
| `sheet/useSheetActions.ts` · feedback | picker / {number} cancel sheet | sheetEvSomeone / sheetCancelledFmt | MOVED |
| `inbox/InboxScreen.tsx` · title/chips/receipts | Inbox / Problems / Requests / Desk / Last 7 days / Not received / Not approved / Not rejected / Reject request? / {name} stays out of the catalog. / Already recorded / Syncing… / Offline · tap to retry | inboxTitle / inboxProblems / inboxRequests / inboxDesk / inboxLast7 / inboxNotReceived / inboxNotApproved / inboxNotRejected / inboxRejectTitle / inboxRejectBodyFmt / inboxAlreadyDone / inboxSyncing / inboxOffline | MOVED |
| `inbox/{DeskTab,ProblemsTab,RequestsTab}.tsx` · list states | Synced / Received / Nothing at desk / {number} line {line} / No problems / New / {n} per box / Reject / Approve / No requests | inboxSynced / inboxReceived / inboxNothingAtDesk / inboxSheetLineFmt / inboxNoProblems / inboxNewTag / inboxPerBoxFmt / inboxReject / inboxApprove / inboxNoRequests | MOVED |
| `inbox/RecentSection.tsx` · receipts | Recent / Nothing in the last 7 days / Last 7 days / Approved / Rejected / Received / units / resolution words | inboxRecentTitle / inboxRecentEmpty / inboxLast7 / inboxRecentApproved / inboxRecentRejected / inboxReceived / units / inboxRes* | MOVED |
| `inbox/{ReviewPanel,ResolvePanel}.tsx` · panel labels/decisions | Approve item / Name / Code / Per box / Add photo / Photo added / Reject request? / Reason / Reject request / Resolve problem / Accept {n} / Takes {n} from {rack} / Writes {n} onto {rack} / Choose what should happen / Note (optional) / Told the picker… | inboxApproveTitle / inboxName / inboxCode / inboxPerBoxLabel / inboxPhotoAdd / inboxPhotoAdded / inboxRejectTitle / inboxRejectReason / inboxRejectCta / inboxResolveTitle / inboxAcceptFmt / inboxAcceptTakesFmt / inboxAcceptWritesFmt / inboxPickAResolution / inboxNote / inboxNotePlaceholder | MOVED |
| `inbox/shared.tsx` · kind/resolution/rows | Rack full / Short stock / Wrong item / Damaged / Other / Accepted count / Rack changed / Sent back / Dismissed / Someone / picked / Out / At desk / Problem / of | inboxKind* / inboxRes* / inboxSomeone / inboxPicked / inboxOutTag / inboxAtDeskTag / inboxProblemTag / inboxOfWord | MOVED |
| `inventory/ItemCards.tsx` · catalog/rack/history/arrival cards | on hand / Incoming / units / {n} on hand / available / Reserved / In / In progress | invOnHandWord / invFilterIncoming / units / invOnHandFmt / invAvailableWord / invReservedLabel / invFilterIn / invInProgress | MOVED |
| `inventory/SkuPhotoBlock.tsx` · photo picker | Photo / Optional | invPhoto / invOptional | MOVED |
| `racks/RackCards.tsx` · rack card | {n} items / No items / units / Reserved / Incoming | racksItemsFmt / racksNoItems / units / racksReserved / racksIncoming | MOVED |
| `racks/RackParts.tsx` · contents | New count / available / Reserved / Incoming | racksNewCount / racksAvailable / racksReserved / racksIncoming | MOVED |
| `racks/RackForm.tsx` · fields | Rack code / Zone / Pick a zone / Note / Optional | racksRackCode / racksZone / racksPickZone / racksNote / racksOptional | MOVED |
| `racks/SetFillSheet.tsx` · levels | Empty / Low / Half / High / Full / Fill set to {word}. | fillEmpty / fillLow / fillHalf / fillHigh / fillFull / racksFillSetFmt | MOVED |
| `racks/AdjustPanel.tsx` · count adjustment | Adjusted to {n}. / On hand / Reserved / New count / units / Reason / Why is the count wrong? / Required / {from} → {to} units / Available {n} / Confirm {delta} | racksAdjustedToFmt / racksOnHand / racksReservedLabel / racksNewCount / units / racksReason / racksReasonPlaceholder / racksRequired / racksAdjustConsequenceFmt / racksAdjustAvailableFmt / racksConfirmAdjustFmt | MOVED |
| `SheetsScreen.tsx` · board header, filters, section names, empty states and new-sheet sheet | Sheets / Sheet, item or picker / All / In / Out / Mine / Need picker / At desk / Drafts / Needs picker / In progress / Done today / Done / Cancelled / No sheets yet / No sheets match / New sheet / Stock In / Stock Out | sheetsTitle / sheetsSearch / sheetsAll / sheetsIn / sheetsOut / sheetsMine / sheetsNeedPicker / sheetsAtDesk / sheetsDrafts / sheetsNeedsPicker / sheetsInProgress / sheetsDoneToday / sheetsDone / sheetsCancelled / sheetsEmptyTitle / sheetsNoMatchTitle / sheetsNewSheet / sheetsStockIn / sheetsStockOut | MOVED |
| `SheetsScreen.tsx` · card caption and sync state | line / lines / just now / {n}m ago / {n}h ago / {n}d ago / Live / Syncing / Offline, tap to retry / Synced / Not synced yet | sheetsLineOne / sheetsLinesFmt / sheetsJustNow / sheetsMinutesAgoFmt / sheetsHoursAgoFmt / sheetsDaysAgoFmt / live / syncing / sheetsOffline / synced / notSynced | MOVED |
| `sheets/SheetCard.tsx` · tags and picker strip | IN / OUT / status words / Problem / Stale / units / Free pickers / FREE | moveIn / moveOut / homeStatus* / sheetsProblemTag / sheetsStaleTag / units / sheetsFreePickers / sheetsFreeTag | MOVED |
| `CreateRackScreen.tsx` · form title, duplicate and CTA | New rack / {code} exists / Create rack | racksNewRackTitle / racksCodeTakenFmt / racksCreateRack | MOVED |
| `EditRackScreen.tsx` · missing state and archive flow | Rack / That rack is gone / It may have been archived. / Archive / Archive rack / Rack not empty / {n} units / Keep / Save / {code} archived. | racksZoneOne / racksGoneTitle / racksGoneBody / racksArchiveSection / racksArchiveRack / racksNotEmpty / racksUnitPillFmt / racksKeep / save / racksArchivedFmt | MOVED |

## Remaining inventory and decisions

- `home/strings.ts`, `stock/strings.ts`, `sheet/strings.ts`, `inbox/strings.ts`, `inventory/strings.ts` and `sheets/strings.ts` were deleted after their production callers migrated. Rack detail, QR and labels production callers also migrated; `racks/strings.ts` remains for two test-only callers. The full bounded rack inventory is in `docs/I18N-RACK-AREA.md`.
- `home/strings.ts` had an unused `addItem` and `askPriya` in its map; equivalent keys `homeAddItem` and `homeAskPriya` remain available in the registry. `home/data.ts` now accepts the hook's `t`, and `home/parts.tsx` calls the hook in components.
- `SettingsScreen.tsx` offers English, తెలుగు, हिन्दी as three chips in the language bottom sheet, each calling `app.setLang(l.code)`.
- `NotificationsScreen.tsx` already used `renderNotification(item.kind, item.params, currentLang())`, preserving structured notification data. Its fallback `clockLabel()` may still use the store's clock format.
- Other screens still have `numberOfLines={1}` and English date/number formatting. Translated line limits touched here were raised to two; Settings and picker Settings avatar initials and fixed print-label values remain one line because they are single-character/printed identifiers. No `fontFamily` occurrence was found in `src/screens/**/*.tsx` by content search.
- No test or typecheck was run: shell commands and test edits were explicitly excluded from this task.
