import React from 'react';
import { useWallet } from '../hooks/useWallet';
import './WalletConnection.css';

const WalletConnection: React.FC = () => {
  const {
    account,
    isConnected,
    isConnecting,
    chainId,
    error,
    connectWallet,
    disconnectWallet,
    switchToSepolia,
    isMetaMaskInstalled,
  } = useWallet();

  const isSepoliaNetwork = chainId === BigInt(11155111); // Sepolia chainId

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  if (!isMetaMaskInstalled) {
    return (
      <div className="wallet-connection">
        <div className="wallet-error">
          <h3>MetaMask Required</h3>
          <p>Please install MetaMask wallet extension to use this application</p>
          <a
            href="https://metamask.io/download/"
            target="_blank"
            rel="noopener noreferrer"
            className="install-button"
          >
            Install MetaMask
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="wallet-connection">
      <div className="wallet-header">
        <h2>Wallet Connection</h2>
      </div>

      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      {!isConnected ? (
        <div className="connect-section">
          <p>Connect your wallet to start using the Privacy Matching System</p>
          <button
            onClick={connectWallet}
            disabled={isConnecting}
            className="connect-button"
          >
            {isConnecting ? 'Connecting...' : 'Connect MetaMask'}
          </button>
        </div>
      ) : (
        <div className="connected-section">
          <div className="account-info">
            <div className="account-address">
              <span className="label">Account Address:</span>
              <span className="address">{formatAddress(account!)}</span>
            </div>
            
            <div className="network-info">
              <span className="label">Network:</span>
              <span className={`network ${isSepoliaNetwork ? 'correct' : 'incorrect'}`}>
                {isSepoliaNetwork ? 'Sepolia Testnet' : `Chain ID: ${chainId}`}
              </span>
            </div>
          </div>

          {!isSepoliaNetwork && (
            <div className="network-warning">
              <p>⚠️ Please switch to Sepolia testnet</p>
              <button onClick={switchToSepolia} className="switch-network-button">
                Switch to Sepolia
              </button>
            </div>
          )}

          <div className="wallet-actions">
            <button onClick={disconnectWallet} className="disconnect-button">
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default WalletConnection;