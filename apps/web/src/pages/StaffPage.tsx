import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Trash2, X } from 'lucide-react';
import { USER_ROLES, type UserRole } from '@bms/shared';
import { Skeleton, TextLinesSkeleton } from '../components/Skeleton';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { can } from '../lib/permissions';
import { useMinLoading } from '../lib/useMinLoading';

interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

interface StaffDetail extends StaffMember {
  updatedAt: string;
  _count: { orders: number; issuedReceipts: number; activityLogs: number };
}

export function StaffPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canManage = can(user?.role, 'manageStaff');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('CASHIER');

  const [viewing, setViewing] = useState<StaffMember | null>(null);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [deleting, setDeleting] = useState<StaffMember | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: () => apiFetch<StaffMember[]>('/auth/staff'),
  });

  const showSkeleton = useMinLoading(isLoading);

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/auth/staff', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role }),
      }),
    onSuccess: () => {
      setName('');
      setEmail('');
      setPassword('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
    onError: (err: Error) => setError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/auth/staff/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleting(null);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
    onError: (err: Error) => setError(err.message),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    createMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Staff & Roles</h1>
        <p className="mt-1 text-sm text-smoke-500">Manage bakery staff accounts and permissions</p>
      </div>

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="shrink-0 text-rose-500 hover:text-rose-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {canManage && (
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-smoke-200 bg-white p-4"
        >
          <input
            type="text"
            required
            placeholder="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-40 flex-1 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-48 flex-1 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password (min 6)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-40 rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="rounded-lg border border-smoke-300 px-3 py-2 text-sm"
          >
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700"
          >
            Add Staff
          </button>
        </form>
      )}

      <div className="table-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-smoke-200 bg-smoke-50 text-xs uppercase text-smoke-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              {canManage && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-smoke-100">
            {showSkeleton &&
              Array.from({ length: 5 }, (_, r) => (
                <tr key={r}>
                  {Array.from({ length: canManage ? 5 : 4 }, (_, c) => (
                    <td key={c} className="px-4 py-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))}
            {!showSkeleton &&
              staff.map((member) => (
              <tr key={member.id}>
                <td className="px-4 py-3 font-medium">{member.name}</td>
                <td className="px-4 py-3 text-smoke-600">{member.email}</td>
                <td className="px-4 py-3 text-xs font-semibold">{member.role}</td>
                <td className="px-4 py-3 text-xs">
                  {member.isActive ? (
                    <span className="text-emerald-700">Active</span>
                  ) : (
                    <span className="text-smoke-400">Disabled</span>
                  )}
                </td>
                {canManage && (
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        title="View"
                        onClick={() => setViewing(member)}
                        className="rounded-lg p-1.5 text-smoke-500 hover:bg-smoke-100 hover:text-smoke-700"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Edit"
                        onClick={() => setEditing(member)}
                        className="rounded-lg p-1.5 text-smoke-500 hover:bg-smoke-100 hover:text-smoke-700"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={() => {
                          setError(null);
                          setDeleting(member);
                        }}
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viewing && <ViewStaffModal member={viewing} onClose={() => setViewing(null)} />}

      {editing && (
        <EditStaffModal
          member={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            queryClient.invalidateQueries({ queryKey: ['staff'] });
          }}
        />
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-smoke-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold">Delete staff member?</h2>
            <p className="mt-2 text-sm text-smoke-600">
              You are about to permanently delete{' '}
              <span className="font-semibold text-smoke-800">{deleting.name}</span> (
              {deleting.email}). This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="rounded-lg border border-smoke-300 px-4 py-2 text-sm font-medium hover:bg-smoke-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleting.id)}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ViewStaffModal({ member, onClose }: { member: StaffMember; onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ['staff', member.id],
    queryFn: () => apiFetch<StaffDetail>(`/auth/staff/${member.id}`),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-smoke-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Staff details</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-smoke-500 hover:bg-smoke-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isLoading || !data ? (
          <TextLinesSkeleton className="py-4" lines={7} />
        ) : (
          <dl className="space-y-3 text-sm">
            <Row label="Name" value={data.name} />
            <Row label="Email" value={data.email} />
            <Row label="Role" value={data.role} />
            <Row label="Status" value={data.isActive ? 'Active' : 'Disabled'} />
            <Row label="Created" value={new Date(data.createdAt).toLocaleString()} />
            <Row label="Last updated" value={new Date(data.updatedAt).toLocaleString()} />
            <div className="border-t border-smoke-100 pt-3">
              <Row label="Orders handled" value={String(data._count.orders)} />
              <Row label="Receipts issued" value={String(data._count.issuedReceipts)} />
              <Row label="Activity entries" value={String(data._count.activityLogs)} />
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-smoke-500">{label}</dt>
      <dd className="text-right font-medium text-smoke-800">{value}</dd>
    </div>
  );
}

function EditStaffModal({
  member,
  onClose,
  onSaved,
}: {
  member: StaffMember;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(member.name);
  const [email, setEmail] = useState(member.email);
  const [role, setRole] = useState<UserRole>(member.role);
  const [isActive, setIsActive] = useState(member.isActive);
  const [password, setPassword] = useState('');

  const mutation = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = { name, email, role, isActive };
      if (password) body.password = password;
      return apiFetch(`/auth/staff/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: onSaved,
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    mutation.mutate();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-smoke-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Edit staff member</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-smoke-500 hover:bg-smoke-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mutation.isError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {(mutation.error as Error).message}
          </div>
        )}

        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-smoke-600">Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-smoke-600">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
          </label>

          <div className="flex gap-3">
            <label className="block flex-1">
              <span className="mb-1 block text-xs font-medium text-smoke-600">Role</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
              >
                {USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block flex-1">
              <span className="mb-1 block text-xs font-medium text-smoke-600">Status</span>
              <select
                value={isActive ? 'active' : 'disabled'}
                onChange={(e) => setIsActive(e.target.value === 'active')}
                className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
              >
                <option value="active">Active</option>
                <option value="disabled">Disabled</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-smoke-600">
              New password (leave blank to keep current)
            </span>
            <input
              type="password"
              minLength={6}
              placeholder="Optional"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-smoke-300 px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-smoke-300 px-4 py-2 text-sm font-medium hover:bg-smoke-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-lg bg-pink-600 px-4 py-2 text-sm font-medium text-white hover:bg-pink-700 disabled:opacity-60"
          >
            {mutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
