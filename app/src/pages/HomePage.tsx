import React from 'react';
import { Link } from 'react-router-dom';

const HomePage: React.FC = () => {
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-purple-600 to-blue-600 text-white py-20">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-5xl md:text-6xl font-bold mb-6">
            StyleScheduler
          </h1>
          <p className="text-xl md:text-2xl mb-8 max-w-3xl mx-auto">
            Book salon and spa services instantly. Discover nearby providers,
            check real-time availability, and schedule appointments with ease.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/discover"
              className="bg-white text-purple-600 px-8 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors"
            >
              Find Salons Near You
            </Link>
            <Link
              to="/auth"
              className="border-2 border-white text-white px-8 py-3 rounded-lg font-semibold hover:bg-white hover:text-purple-600 transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-12">
            Why Choose StyleScheduler?
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-purple-600 rounded-full mx-auto mb-4 flex items-center justify-center">
                <span className="text-white text-2xl">📍</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Location-Based Discovery</h3>
              <p className="text-gray-600">
                Find the best salons and spas near your location with distance-based search and filtering.
              </p>
            </div>
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-purple-600 rounded-full mx-auto mb-4 flex items-center justify-center">
                <span className="text-white text-2xl">⏰</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Real-Time Availability</h3>
              <p className="text-gray-600">
                See live slot availability and book appointments instantly without phone calls.
              </p>
            </div>
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-purple-600 rounded-full mx-auto mb-4 flex items-center justify-center">
                <span className="text-white text-2xl">👥</span>
              </div>
              <h3 className="text-xl font-semibold mb-3">Group Bookings</h3>
              <p className="text-gray-600">
                Book for multiple people in the same slot with our flexible capacity system.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PWA Features */}
      <section className="py-20">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-8">
            Install Our PWA
          </h2>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            Get the full app experience on any device. Works offline and sends push notifications.
          </p>
          <button
            onClick={() => {
              if ('serviceWorker' in navigator) {
                // PWA install prompt logic would go here
                alert('PWA installation available!');
              }
            }}
            className="bg-purple-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-purple-700 transition-colors"
          >
            Install App
          </button>
        </div>
      </section>
    </div>
  );
};

export default HomePage;