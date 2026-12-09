import { memo } from 'react';
import Patch from './Patch.jsx';
import Details from './Details.jsx';
import { formatLaunchDate } from '../utils/format.js';

const statusTone = (abbrev = '') => {
  const a = abbrev.toLowerCase();
  if (a === 'success') return 'good';
  if (a.includes('failure')) return 'bad';
  return 'neutral';
};

function LaunchRow({ launch }) {
  const { label, title, dateTime } = formatLaunchDate(launch.date, launch.datePrecision);
  return (
    <tr className="row">
      <td className="cell cell--mission">
        <div className="mission-wrap">
          <span className="mission" title={launch.mission}>{launch.mission}</span>
          {launch.status && (
            <span className={`badge badge--${statusTone(launch.status.abbrev)}`}>{launch.status.abbrev || launch.status.name}</span>
          )}
        </div>
      </td>
      <td className="cell cell--rocket">{launch.rocket}</td>
      <td className="cell cell--date">
        <time dateTime={dateTime} title={title}>{label}</time>
      </td>
      <td className="cell cell--details"><Details text={launch.details} /></td>
      <td className="cell cell--patch"><Patch src={launch.patch} label={launch.mission} /></td>
    </tr>
  );
}

export default memo(LaunchRow);
