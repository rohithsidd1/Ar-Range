import React from 'react';
import {View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {
  recentReceived,
  recentResolved,
  recentReviewed,
} from '../../store/selectors';
import {Row, SectionHeader, Stack} from '../../ui/primitives';
import {T} from '../../ui/T';
import {atTime, RES_WORD, userNameOf} from './shared';
import {useStrings} from '../../i18n/useStrings';

/**
 * The last seven days of work this desk finished.
 *
 * Read-only, and that is the point: the Inbox is a queue of things to do, and
 * this is the receipt for the ones already done. There is no action on any row
 * and no way back into them — a resolved problem or a received sheet is not
 * something a manager edits from their phone at the desk.
 */
export const RecentSection = () => {
  const t = useStrings();
  const app = useAppData();
  const resolved = recentResolved(app.issues);
  const reviewed = recentReviewed(app.requests);
  const received = recentReceived(app.sheets);

  if (
    resolved.length === 0 &&
    reviewed.length === 0 &&
    received.length === 0
  ) {
    return (
      <View>
         <SectionHeader title={t('inboxRecentTitle')} />
        <T v="body" color="secondary">
           {t('inboxRecentEmpty')}
        </T>
      </View>
    );
  }

  return (
    <View>
       <SectionHeader title={t('inboxRecentTitle')} meta={t('inboxLast7')} />
      <Stack gap="x3">
        {resolved.map(i => {
          const sheet = app.sheets.find(sh => sh.id === i.sheetId);
          return (
            <Row
              key={`res-${i.id}`}
               title={i.resolution ? t(RES_WORD[i.resolution]) : t('inboxRecentTitle')}
              sub={`${
                sheet ? `${sheet.number}, ` : ''
              }${userNameOf(app.users, i.resolvedBy)}, ${atTime(i.resolvedAt)}`}
            />
          );
        })}
        {reviewed.map(r => (
          <Row
            key={`rev-${r.id}`}
             title={t(r.status === 'approved' ? 'inboxRecentApproved' : 'inboxRecentRejected')}
            sub={`${
              r.status === 'approved' ? r.name : r.rejectReason ?? ''
            }, ${atTime(r.reviewedAt)}`}
          />
        ))}
        {received.map(sh => (
          <Row
            key={`rec-${sh.id}`}
             title={`${sh.number} ${t('inboxReceived')}`}
            sub={`${app
              .derived(sh)
               .totalUnits.toLocaleString('en-IN')} ${t('units')}, ${atTime(
              sh.completedAt,
            )}`}
          />
        ))}
      </Stack>
    </View>
  );
};
