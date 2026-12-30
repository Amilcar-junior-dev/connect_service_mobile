import { Fragment } from 'react';

import type { BookingSummary } from '~/utils/bookingSummary';

export const Summary = ({ rows, total }: BookingSummary) => (
  <dl className={`summary`}>
    {rows.map((row) => (
      <div key={row.label}>
        <dt>{row.label}</dt>
        <dd>
          {row.lines.map((line, index) => (
            <Fragment key={`${line}-${index}`}>
              {index > 0 && <br />}
              {line}
            </Fragment>
          ))}
        </dd>
      </div>
    ))}
    {total && (
      <div className={`summary-total`}>
        <dt>Total</dt>
        <dd>{total}</dd>
      </div>
    )}
  </dl>
);
