import React from 'react';
import { useParams } from 'react-router-dom';

const SalonPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-6">Salon Details</h1>
        <p className="text-gray-600">Salon ID: {id}</p>
        {/* TODO: Implement salon details, services, booking interface */}
      </div>
    </div>
  );
};

export default SalonPage;