import { useState, useEffect, useCallback } from 'react';
import { ethers, BrowserProvider } from 'ethers';

interface WalletState {
  account: string | null;
  provider: BrowserProvider | null;
  signer: ethers.JsonRpcSigner | null;
  isConnected: boolean;
  isConnecting: boolean;
  chainId: bigint | null;
  isCorrectNetwork: boolean;
  error: string | null;
}

export const useWallet = () => {
  const [walletState, setWalletState] = useState<WalletState>({
    account: null,
    provider: null,
    signer: null,
    isConnected: false,
    isConnecting: false,
    chainId: null,
    isCorrectNetwork: false,
    error: null,
  });

  // 检查是否安装了MetaMask
  const isMetaMaskInstalled = useCallback(() => {
    return typeof window !== 'undefined' && typeof window.ethereum !== 'undefined';
  }, []);

  // 连接钱包
  const connectWallet = useCallback(async () => {
    if (!isMetaMaskInstalled()) {
      setWalletState(prev => ({
        ...prev,
        error: '请安装MetaMask钱包',
      }));
      return;
    }

    setWalletState(prev => ({
      ...prev,
      isConnecting: true,
      error: null,
    }));

    try {
      // 请求连接账户
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      
      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const account = await signer.getAddress();
      const network = await provider.getNetwork();

      setWalletState(prev => ({
        ...prev,
        account,
        provider,
        signer,
        isConnected: true,
        isConnecting: false,
        chainId: network.chainId,
        isCorrectNetwork: network.chainId === BigInt(11155111), // Sepolia testnet
        error: null,
      }));
    } catch (error: any) {
      setWalletState(prev => ({
        ...prev,
        isConnecting: false,
        error: error.message || '连接钱包失败',
      }));
    }
  }, [isMetaMaskInstalled]);

  // 断开钱包连接
  const disconnectWallet = useCallback(() => {
    setWalletState({
      account: null,
      provider: null,
      signer: null,
      isConnected: false,
      isConnecting: false,
      chainId: null,
      isCorrectNetwork: false,
      error: null,
    });
  }, []);

  // 切换到Sepolia测试网
  const switchToSepolia = useCallback(async () => {
    if (!isMetaMaskInstalled()) {
      setWalletState(prev => ({
        ...prev,
        error: '请安装MetaMask钱包',
      }));
      return;
    }

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0xaa36a7' }], // Sepolia chainId
      });
    } catch (switchError: any) {
      // 如果网络不存在，尝试添加
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: '0xaa36a7',
                chainName: 'Sepolia Test Network',
                nativeCurrency: {
                  name: 'ETH',
                  symbol: 'ETH',
                  decimals: 18,
                },
                rpcUrls: ['https://sepolia.infura.io/v3/'],
                blockExplorerUrls: ['https://sepolia.etherscan.io/'],
              },
            ],
          });
        } catch (addError: any) {
          setWalletState(prev => ({
            ...prev,
            error: '添加Sepolia网络失败: ' + addError.message,
          }));
        }
      } else {
        setWalletState(prev => ({
          ...prev,
          error: '切换到Sepolia网络失败: ' + switchError.message,
        }));
      }
    }
  }, [isMetaMaskInstalled]);

  // 监听账户变化
  useEffect(() => {
    if (!isMetaMaskInstalled()) return;

    const handleAccountsChanged = (accounts: string[]) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else {
        setWalletState(prev => ({
          ...prev,
          account: accounts[0],
        }));
      }
    };

    const handleChainChanged = (chainId: string) => {
      setWalletState(prev => ({
        ...prev,
        chainId: BigInt(parseInt(chainId, 16)),
        isCorrectNetwork: BigInt(parseInt(chainId, 16)) === BigInt(11155111),
      }));
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);

    return () => {
      window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum.removeListener('chainChanged', handleChainChanged);
    };
  }, [isMetaMaskInstalled, disconnectWallet]);

  // 初始化时检查是否已连接
  useEffect(() => {
    const checkConnection = async () => {
      if (!isMetaMaskInstalled()) return;

      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          const provider = new BrowserProvider(window.ethereum);
          const signer = await provider.getSigner();
          const network = await provider.getNetwork();

          setWalletState(prev => ({
            ...prev,
            account: accounts[0],
            provider,
            signer,
            isConnected: true,
            chainId: network.chainId,
            isCorrectNetwork: network.chainId === BigInt(11155111), // Sepolia testnet
          }));
        }
      } catch (error) {
        console.error('检查钱包连接状态失败:', error);
      }
    };

    checkConnection();
  }, [isMetaMaskInstalled]);

  return {
    ...walletState,
    connectWallet,
    disconnectWallet,
    switchToSepolia,
    isMetaMaskInstalled: isMetaMaskInstalled(),
  };
};

// 扩展Window接口以包含ethereum
declare global {
  interface Window {
    ethereum?: any;
  }
}