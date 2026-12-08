import React, { useEffect, useState } from 'react';
import { Shield, Users, Package, DollarSign, Search } from 'lucide-react';
import { apiClient, extractApiError } from '../shared/api/apiClient';
import { useAuth } from '../features/auth/AuthContext';
import { LoadingState, ErrorState } from '../shared/ui/FeedbackStates';

interface OverviewStats {
  totalClients: number;
  activeClients: number;
  totalOrders: number;
  totalRevenue: number;
}

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  active: boolean;
  createdAt: string;
}

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, usersRes] = await Promise.all([
        apiClient.get<OverviewStats>('/admin/analytics/overview'),
        apiClient.get<{ content: AdminUserRow[] }>('/admin/users', { params: { page: 0, size: 50 } }),
      ]);
      setOverview(ovRes.data);
      setUsers(usersRes.data.content);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  if (user?.role !== 'ADMIN') {
    return (
      <div className="glass-card" style={{ padding: 32, textAlign: 'center', color: '#fca5a5' }}>
        <Shield size={36} style={{ marginBottom: 8 }} />
        <h2>403 Forbidden — ADMIN role required</h2>
      </div>
    );
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => void loadAdminData()} />;

  const filteredUsers = users.filter(
    (u) =>
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.fullName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Shield size={24} style={{ color: 'var(--neon-cyan)' }} />
        <h1 style={{ fontSize: '1.65rem', fontWeight: 800 }}>Admin Console</h1>
      </div>

      {overview && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <div className="glass-card" style={{ padding: 20 }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={16} /> Total Clients
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--neon-cyan)', marginTop: 6 }}>
              {overview.totalClients}
            </div>
          </div>
          <div className="glass-card" style={{ padding: 20 }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Package size={16} /> Total Orders
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--neon-purple)', marginTop: 6 }}>
              {overview.totalOrders}
            </div>
          </div>
          <div className="glass-card" style={{ padding: 20 }}>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <DollarSign size={16} /> Revenue
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--neon-green)', marginTop: 6 }}>
              ${overview.totalRevenue}
            </div>
          </div>
        </div>
      )}

      <div className="glass-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Registered Clients</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 260 }}>
            <Search size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              className="input-dark"
              placeholder="Search by email or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', textAlign: 'left' }}>
                <th style={{ padding: '10px 8px' }}>Name</th>
                <th style={{ padding: '10px 8px' }}>Email</th>
                <th style={{ padding: '10px 8px' }}>Role</th>
                <th style={{ padding: '10px 8px' }}>Registered</th>
                <th style={{ padding: '10px 8px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => (
                <tr key={u.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '10px 8px', fontWeight: 600 }}>{u.fullName}</td>
                  <td style={{ padding: '10px 8px' }}>{u.email}</td>
                  <td style={{ padding: '10px 8px', color: 'var(--neon-cyan)' }}>{u.role}</td>
                  <td style={{ padding: '10px 8px', color: 'var(--text-secondary)' }}>
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '10px 8px' }}>
                    <button
                      className="btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={async () => {
                        await apiClient.patch(`/admin/users/${u.id}/status`, null, {
                          params: { active: !u.active },
                        });
                        await loadAdminData();
                      }}
                    >
                      {u.active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
