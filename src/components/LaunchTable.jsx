import LaunchRow from './LaunchRow.jsx';
import { PAGE_SIZE } from '../config.js';

const SkeletonRow = () => (
  <tr className="row row--skeleton" aria-hidden="true">
    <td className="cell cell--mission"><div className="mission-wrap"><span className="skeleton skeleton--title" /><span className="skeleton skeleton--badge" /></div></td>
    <td className="cell cell--rocket"><span className="skeleton skeleton--short" /></td>
    <td className="cell cell--date"><span className="skeleton skeleton--short" /></td>
    <td className="cell cell--details"><span className="skeleton skeleton--line" /><span className="skeleton skeleton--line" /><span className="skeleton skeleton--line" /><span className="skeleton skeleton--link" /></td>
    <td className="cell cell--patch"><span className="skeleton skeleton--patch" /></td>
  </tr>
);

export default function LaunchTable({ launches, loading, caption }) {
  return (
    <div className="table-card">
      {/* Explicit roles keep table semantics when the CSS turns rows into cards below 900px. */}
      <table className="table" role="table" aria-busy={loading}>
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Mission name</th>
            <th scope="col" role="columnheader">Rocket name</th>
            <th scope="col" role="columnheader">Launch date</th>
            <th scope="col" role="columnheader">Details</th>
            <th scope="col" role="columnheader">Patch</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {loading
            ? Array.from({ length: PAGE_SIZE }, (_, i) => <SkeletonRow key={i} />)
            : launches.map((l) => <LaunchRow key={l.id} launch={l} />)}
        </tbody>
      </table>
    </div>
  );
}
