import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { salonsApi } from '../lib/api';

const DiscoverPage: React.FC = () => {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [searchParams, setSearchParams] = useState({
    q: '',
    radius: 10,
    lat: 0,
    lng: 0,
  });

  // Get user location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setLocation({ lat: latitude, lng: longitude });
          setSearchParams(prev => ({ ...prev, lat: latitude, lng: longitude }));
        },
        (error) => {
          console.error('Error getting location:', error);
          // Default to San Francisco
          const defaultLocation = { lat: 37.7749, lng: -122.4194 };
          setLocation(defaultLocation);
          setSearchParams(prev => ({ ...prev, ...defaultLocation }));
        }
      );
    }
  }, []);

  const { data: salonsData, isLoading } = useQuery({
    queryKey: ['salons', searchParams],
    queryFn: () => salonsApi.search(searchParams),
    enabled: !!location,
  });

  const salons = salonsData?.data?.salons || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-4">Discover Salons</h1>
          <div className="flex flex-col md:flex-row gap-4">
            <input
              type="text"
              placeholder="Search salons, services..."
              value={searchParams.q}
              onChange={(e) => setSearchParams(prev => ({ ...prev, q: e.target.value }))}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
            <select
              value={searchParams.radius}
              onChange={(e) => setSearchParams(prev => ({ ...prev, radius: Number(e.target.value) }))}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value={5}>5 km</option>
              <option value={10}>10 km</option>
              <option value={20}>20 km</option>
              <option value={50}>50 km</option>
            </select>
          </div>
        </div>

        {/* Results */}
        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-lg shadow-md p-6 animate-pulse">
                <div className="h-4 bg-gray-300 rounded mb-4"></div>
                <div className="h-3 bg-gray-300 rounded mb-2"></div>
                <div className="h-3 bg-gray-300 rounded w-2/3"></div>
              </div>
            ))}
          </div>
        ) : salons.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No salons found in your area.</p>
            <p className="text-gray-400">Try expanding your search radius.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {salons.map((salon: any) => (
              <Link
                key={salon.id}
                to={`/salon/${salon.id}`}
                className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6"
              >
                <h3 className="text-xl font-semibold mb-2">{salon.name}</h3>
                <p className="text-gray-600 mb-2">{salon.description}</p>
                <p className="text-sm text-gray-500 mb-3">{salon.addressText}</p>
                <div className="flex justify-between items-center text-sm text-gray-600">
                  <span>{salon._count?.services || 0} services</span>
                  <span>{salon._count?.staff || 0} staff</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DiscoverPage;