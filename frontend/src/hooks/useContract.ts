import { useState, useCallback, useEffect, useMemo } from 'react';
import { ethers, Contract, parseEther, formatEther, keccak256, toUtf8Bytes } from 'ethers';
import { CONTRACT_ADDRESS, CONTRACT_ABI } from '../contracts/PrivacyMatching';

interface ContractState {
  contract: Contract | null;
  registrationFee: string;
  matchingFee: string;
  loading: boolean;
  error: string | null;
}

interface UseContractReturn extends ContractState {
  registerProfile: (privateData: string, attr1: number, attr2: number, attr3: number) => Promise<any>;
  createMatch: (targetUserAddress: string) => Promise<any>;
  acceptMatch: (matchId: string) => Promise<any>;
  getUserProfile: (userAddress: string) => Promise<any>;
  getUserMatches: (userAddress: string) => Promise<any>;
  getStats: () => Promise<any>;
  deactivateProfile: () => Promise<any>;
  reactivateProfile: () => Promise<any>;
}

export const useContract = (signer: ethers.JsonRpcSigner | null): UseContractReturn => {
  const [contractState, setContractState] = useState<ContractState>({
    contract: null,
    registrationFee: '0',
    matchingFee: '0',
    loading: false,
    error: null,
  });

  // 创建合约实例
  const contract = useMemo(() => {
    if (!signer) return null;
    return new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
  }, [signer]);

  // 获取合约费用信息
  useEffect(() => {
    const fetchFees = async () => {
      if (!contract) return;

      setContractState(prev => ({ ...prev, loading: true, error: null }));

      try {
        const [regFee, matchFee] = await Promise.all([
          contract.registrationFee(),
          contract.matchingFee(),
        ]);

        setContractState(prev => ({
          ...prev,
          contract,
          registrationFee: formatEther(regFee),
          matchingFee: formatEther(matchFee),
          loading: false,
        }));
      } catch (error: any) {
        setContractState(prev => ({
          ...prev,
          contract,
          loading: false,
          error: error.message || '获取合约信息失败',
        }));
      }
    };

    fetchFees();
  }, [contract]);

  // 注册用户资料
  const registerProfile = async (
    privateData: string,
    attr1: number,
    attr2: number,
    attr3: number
  ) => {
    if (!contract || !contractState.registrationFee) {
      throw new Error('合约未初始化');
    }

    try {
      // 计算私有数据的哈希
      const hashedData = keccak256(toUtf8Bytes(privateData));
      
      // 发送交易
      const tx = await contract.registerProfile(
        hashedData,
        attr1,
        attr2,
        attr3,
        {
          value: parseEther(contractState.registrationFee),
        }
      );

      return tx;
    } catch (error: any) {
      throw new Error(error.message || '注册资料失败');
    }
  };

  // 创建匹配
  const createMatch = async (targetUserAddress: string) => {
    if (!contract || !contractState.matchingFee) {
      throw new Error('合约未初始化');
    }

    try {
      const tx = await contract.createMatch(targetUserAddress, {
        value: parseEther(contractState.matchingFee),
      });

      return tx;
    } catch (error: any) {
      throw new Error(error.message || '创建匹配失败');
    }
  };

  // 接受匹配
  const acceptMatch = async (matchId: string) => {
    if (!contract) {
      throw new Error('合约未初始化');
    }

    try {
      const tx = await contract.acceptMatch(matchId);
      return tx;
    } catch (error: any) {
      throw new Error(error.message || '接受匹配失败');
    }
  };

  // 获取用户资料
  const getUserProfile = async (userAddress: string) => {
    if (!contract) {
      throw new Error('合约未初始化');
    }

    try {
      const profile = await contract.profiles(userAddress);
      return {
        hashedData: profile.hashedData,
        attribute1: Number(profile.attribute1),
        attribute2: Number(profile.attribute2),
        attribute3: Number(profile.attribute3),
        isActive: profile.isActive,
        createdAt: new Date(Number(profile.createdAt) * 1000),
      };
    } catch (error: any) {
      throw new Error(error.message || '获取用户资料失败');
    }
  };

  // 获取用户匹配列表
  const getUserMatches = useCallback(async (userAddress: string) => {
    if (!contract) {
      throw new Error('合约未初始化');
    }

    try {
      const matchIds = await contract.getUserMatches(userAddress);
      const matches = await Promise.all(
        matchIds.map(async (matchId: string) => {
          const match = await contract.getMatch(matchId);
          return {
            id: matchId,
            user1: match.user1,
            user2: match.user2,
            score: Number(match.score),
            isRevealed: match.isRevealed,
            createdAt: new Date(Number(match.createdAt) * 1000),
          };
        })
      );
      return matches;
    } catch (error: any) {
      throw new Error(error.message || '获取匹配列表失败');
    }
  }, [contract]);

  // 获取统计信息
  const getStats = useCallback(async () => {
    if (!contract) {
      throw new Error('Contract not initialized');
    }

    try {
      const stats = await contract.getStats();
      // getStats returns [profiles, matches, activeCount] as array of bigint in ethers v6
      return {
        totalProfiles: Number(stats[0]),
        totalMatches: Number(stats[1]),
        activeUsers: Number(stats[2]),
      };
    } catch (error: any) {
      throw new Error(error.message || '获取统计信息失败');
    }
  }, [contract]);

  // 停用资料
  const deactivateProfile = async () => {
    if (!contract) {
      throw new Error('合约未初始化');
    }

    try {
      const tx = await contract.deactivateProfile();
      return tx;
    } catch (error: any) {
      throw new Error(error.message || '停用资料失败');
    }
  };

  // 重新激活资料
  const reactivateProfile = async () => {
    if (!contract) {
      throw new Error('合约未初始化');
    }

    try {
      const tx = await contract.reactivateProfile();
      return tx;
    } catch (error: any) {
      throw new Error(error.message || '重新激活资料失败');
    }
  };

  return {
    ...contractState,
    registerProfile,
    createMatch,
    acceptMatch,
    getUserProfile,
    getUserMatches,
    getStats,
    deactivateProfile,
    reactivateProfile,
  };
};