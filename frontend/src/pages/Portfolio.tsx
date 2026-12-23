import { useEffect } from "react";
import Navbar from "@/components/Navbar";
import AIInsights from "@/components/Portfolio/AIInsights";
import HoldingsDashboard from "@/components/Holdings/HoldingsDashboard";
// import DailyProfitChart from "@/components/Portfolio/DailyProfitChart"; // Commented out for future use
import LoadingIndicator from "@/components/LoadingIndicator";
import { useState } from "react";

const Portfolio = () => {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simulate loading time
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <LoadingIndicator isLoading={isLoading} timeout={5000}>
      <div className="min-h-screen bg-background">
        <Navbar />
        
          <main className="mx-auto max-w-7xl px-3 sm:px-4 py-6 sm:py-8 pb-bottom-nav lg:px-8 space-y-6 sm:space-y-8 animate-fade-in">
          {/* Holdings Section */}
          <section>
            <HoldingsDashboard />
          </section>
          <AIInsights />

          {/* Daily Profit/Loss Chart - Commented out for future use */}
          {/* <section>
            <DailyProfitChart />
          </section> */}
        </main>
      </div>
    </LoadingIndicator>
  );
};

export default Portfolio;
