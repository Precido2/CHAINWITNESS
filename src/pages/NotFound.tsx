import { Link } from 'react-router-dom';
import { Card, EmptyState } from '../components/ui';

export default function NotFound() {
  return (
    <Card>
      <EmptyState icon={<span className="text-lg font-semibold">404</span>} title="Page not found" action={<Link to="/" className="btn-primary px-4 py-2 text-sm">Go to dashboard</Link>}>
        That page doesn't exist.
      </EmptyState>
    </Card>
  );
}
