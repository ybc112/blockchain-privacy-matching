import React, { useState } from 'react';
import WalletConnection from './components/WalletConnection';
import ProfileRegistration from './components/ProfileRegistration';
import MatchManagement from './components/MatchManagement';
import { useWallet } from './hooks/useWallet';
import './App.css';

type ActiveTab = 'wallet' | 'profile' | 'matches';

function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('wallet');
  const { isConnected, chainId } = useWallet();

  const isSepoliaNetwork = chainId === BigInt(11155111);
  const canUseFeatures = isConnected && isSepoliaNetwork;

  const renderTabContent = () => {
    switch (activeTab) {
      case 'wallet':
        return <WalletConnection />;
      case 'profile':
        return canUseFeatures ? <ProfileRegistration /> : <WalletConnection />;
      case 'matches':
        return canUseFeatures ? <MatchManagement /> : <WalletConnection />;
      default:
        return <WalletConnection />;
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <div className="header-content">
          <h1>Privacy Matching System</h1>
          <p>Blockchain-based Privacy-Preserving Matching Platform</p>
        </div>
      </header>

      <nav className="App-nav">
        <div className="nav-container">
          <button
            className={`nav-button ${activeTab === 'wallet' ? 'active' : ''}`}
            onClick={() => setActiveTab('wallet')}
          >
            Wallet Connection
          </button>
          <button
            className={`nav-button ${activeTab === 'profile' ? 'active' : ''} ${!canUseFeatures ? 'disabled' : ''}`}
            onClick={() => setActiveTab('profile')}
            disabled={!canUseFeatures}
          >
            Profile Registration
          </button>
          <button
            className={`nav-button ${activeTab === 'matches' ? 'active' : ''} ${!canUseFeatures ? 'disabled' : ''}`}
            onClick={() => setActiveTab('matches')}
            disabled={!canUseFeatures}
          >
            Match Management
          </button>
        </div>
      </nav>

      <main className="App-main">
        <div className="main-container">
          {renderTabContent()}
        </div>
      </main>

      <footer className="App-footer">
        <div className="footer-content">
          <p>&copy; 2024 Privacy Matching System. Built on Ethereum blockchain technology.</p>
          {isConnected && (
            <div className="network-status">
              <span className={`status-indicator ${isSepoliaNetwork ? 'connected' : 'warning'}`}>
                {isSepoliaNetwork ? '✓ Sepolia Testnet' : '⚠ Please switch to Sepolia'}
              </span>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}

export default App;
