import LaunchRow from './LaunchRow.jsx';
import { PAGE_SIZE } from '../config.js';

const SkeletonRow = () => (
  <tr className="row row--skeleton" aria-hidden="true">
    <td className="cell cell--mission"><span className="skeleton skeleton--title" /></td>
    <td className="cell cell--rocket"><span className="skeleton skeleton--short" /></td>
    <td className="cell cell--date"><span className="skeleton skeleton--short" /></td>
    <td className="cell cell--details"><span className="skeleton skeleton--line" /><span className="skeleton skeleton--line" /></td>
    <td className="cell cell--patch"><span className="skeleton skeleton--patch" /></td>
  </tr>
);

export default function LaunchTable({ launches, loading, caption }) {
  return (
    <div className="table-card">
      <table className="table" aria-busy={loading}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Mission</th>
            <th scope="col">Rocket</th>
            <th scope="col">Launch date</th>
            <th scope="col">Details</th>
            <th scope="col">Patch</th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: PAGE_SIZE }, (_, i) => <SkeletonRow key={i} />)
            : launches.map((l) => <LaunchRow key={l.id} launch={l} />)}
        </tbody>
      </table>
    </div>
  );
}
