import React from 'react';
import { useAuth } from '../contexts/AuthContext';

const DashboardPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-6">
          Welcome, {user?.name || 'User'}!
        </h1>

        {user?.role === 'salon_admin' ? (
          <div>
            <h2 className="text-xl font-semibold mb-4">Salon Owner Dashboard</h2>
            {/* TODO: Implement salon owner dashboard */}
            <p className="text-gray-600">Manage your salons, services, staff, and bookings.</p>
          </div>
        ) : user?.role === 'super_admin' ? (
          <div>
            <h2 className="text-xl font-semibold mb-4">Admin Dashboard</h2>
            {/* TODO: Implement admin dashboard */}
            <p className="text-gray-600">Manage all salons, users, and system settings.</p>
          </div>
        ) : (
          <div>
            <h2 className="text-xl font-semibold mb-4">Customer Dashboard</h2>
            {/* TODO: Implement customer dashboard */}
            <p className="text-gray-600">View your bookings and discover new services.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;