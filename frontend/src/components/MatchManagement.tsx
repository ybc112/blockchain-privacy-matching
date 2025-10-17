import React, { useState, useEffect, useCallback } from 'react';
import { useContract } from '../hooks/useContract';
import { useWallet } from '../hooks/useWallet';
import './MatchManagement.css';

interface Match {
  id: string;
  user1: string;
  user2: string;
  score: number;
  isRevealed: boolean;
  createdAt: Date;
}

interface Stats {
  totalProfiles: number;
  totalMatches: number;
  activeUsers: number;
}

const MatchManagement: React.FC = () => {
  const { account, signer, isConnected } = useWallet();
  const { contract, matchingFee, createMatch, acceptMatch, getUserMatches, getStats, getUserProfile } = useContract(signer);
  
  const [matches, setMatches] = useState<Match[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [targetAddress, setTargetAddress] = useState('');
  const [isCreatingMatch, setIsCreatingMatch] = useState(false);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // 加载用户匹配列表
  const loadMatches = useCallback(async () => {
    if (!account || !contract) return;

    setIsLoadingMatches(true);
    setError(null);

    try {
      const userMatches = await getUserMatches(account);
      setMatches(userMatches);
    } catch (error: any) {
      console.error('Failed to load matches:', error);
      setError(error.message || 'Failed to load matches');
    } finally {
      setIsLoadingMatches(false);
    }
  }, [account, contract, getUserMatches]);

  // 加载统计信息
  const loadStats = useCallback(async () => {
    if (!contract) return;

    try {
      const statsData = await getStats();
      setStats(statsData);
    } catch (error: any) {
      console.error('Failed to load statistics:', error);
    }
  }, [contract, getStats]);

  // 创建匹配
  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isConnected || !contract) {
      setError('Please connect your wallet first');
      return;
    }

    if (!targetAddress.trim()) {
      setError('Please enter target user address');
      return;
    }

    if (targetAddress.toLowerCase() === account?.toLowerCase()) {
      setError('You cannot create a match with yourself.');
      return;
    }

    // Pre-validate: target must be a registered and active user
    try {
      const targetProfile = await getUserProfile(targetAddress);
      if (!targetProfile || targetProfile.createdAt.getTime() === 0) {
        setError('Target not registered. Ask the user to register a profile first.');
        return;
      }
      if (!targetProfile.isActive) {
        setError('Target profile is inactive.');
        return;
      }
    } catch (profileErr: any) {
      console.error('Failed to fetch target profile:', profileErr);
      setError(profileErr?.message || 'Failed to fetch target profile. Please try again.');
      return;
    }

    setIsCreatingMatch(true);
    setError(null);
    setSuccess(null);

    try {
      const tx = await createMatch(targetAddress);
      setSuccess('Match creation transaction submitted, waiting for confirmation...');
      
      await tx.wait();
      
      setSuccess('Match created successfully!');
      setTargetAddress('');
      
      // 重新加载匹配列表和统计信息
      await Promise.all([loadMatches(), loadStats()]);
      
    } catch (error: any) {
      console.error('Failed to create match:', error);
      setError(error.message || 'Failed to create match, please try again');
    } finally {
      setIsCreatingMatch(false);
    }
  };

  // 接受匹配
  const handleAcceptMatch = async (matchId: string) => {
    if (!contract) return;

    setError(null);
    setSuccess(null);

    try {
      const tx = await acceptMatch(matchId);
      setSuccess('Accept match transaction submitted, waiting for confirmation...');
      
      await tx.wait();
      
      setSuccess('Match accepted successfully!');
      
      // 重新加载匹配列表
      await loadMatches();
      
    } catch (error: any) {
      console.error('Failed to accept match:', error);
      setError(error.message || 'Failed to accept match, please try again');
    }
  };

  // 格式化日期
  const formatDate = (date: Date) => {
    return date.toLocaleString('en-US');
  };

  // 初始化加载数据
  useEffect(() => {
    if (isConnected && contract) {
      loadMatches();
      loadStats();
    }
  }, [isConnected, contract, loadMatches, loadStats]);

  if (!isConnected) {
    return (
      <div className="match-management">
        <div className="not-connected">
          <h3>Please connect your wallet first</h3>
          <p>You need to connect your wallet to manage matches</p>
        </div>
      </div>
    );
  }

  return (
    <div className="match-management">
      <div className="management-header">
        <h2>Match Management</h2>
        <p>Create and manage your privacy matches</p>
      </div>

      {/* 统计信息 */}
      {stats && (
        <div className="stats-section">
          <div className="stat-card">
            <div className="stat-number">{stats.totalProfiles}</div>
            <div className="stat-label">Total Users</div>
          </div>
          <div className="stat-card">
            <div className="stat-number">{stats.activeUsers}</div>
            <div className="stat-label">Active Users</div>
          </div>
          <div className="stat-card">
            <div className="stat-number">{stats.totalMatches}</div>
            <div className="stat-label">Total Matches</div>
          </div>
        </div>
      )}

      {/* 创建匹配表单 */}
      <div className="create-match-section">
        <h3>Create New Match</h3>
        <div className="match-fee">
          <span>Match Fee: {matchingFee} ETH</span>
        </div>
        
        <div className="form-group">
          <label htmlFor="targetAddress">Target User Address</label>
          <input
            type="text"
            id="targetAddress"
            value={targetAddress}
            onChange={(e) => setTargetAddress(e.target.value)}
            placeholder="Enter the wallet address of the user you want to match with"
            className="address-input"
          />
        </div>

        <button
          onClick={handleCreateMatch}
          disabled={!targetAddress || isCreatingMatch}
          className="create-match-btn"
        >
          {isCreatingMatch ? 'Creating...' : 'Create Match'}
        </button>
      </div>

      {/* 错误和成功消息 */}
      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="success-message">
          <p>{success}</p>
        </div>
      )}

      {/* 匹配列表 */}
      <div className="matches-section">
        <h3>My Matches</h3>
        
        {isLoadingMatches ? (
          <div className="loading">Loading...</div>
        ) : matches.length === 0 ? (
          <div className="no-matches">
            <p>No match records yet</p>
          </div>
        ) : (
          <div className="matches-list">
            {matches.map((match) => (
              <div key={match.id} className="match-card">
                <div className="match-info">
                  <div className="match-detail">
                    <span className="label">Match ID:</span>
                    <span className="value">{match.id}</span>
                  </div>
                  <div className="match-detail">
                    <span className="label">Match Score:</span>
                    <span className="value">{match.score}%</span>
                  </div>
                  <div className="match-detail">
                    <span className="label">User 1:</span>
                    <span className="value">
                      {match.user1.toLowerCase() === account?.toLowerCase() ? 
                        `${match.user1} (You)` : match.user1}
                    </span>
                  </div>
                  <div className="match-detail">
                    <span className="label">User 2:</span>
                    <span className="value">
                      {match.user2.toLowerCase() === account?.toLowerCase() ? 
                        `${match.user2} (You)` : match.user2}
                    </span>
                  </div>
                  <div className="match-detail">
                    <span className="label">Created:</span>
                    <span className="value">{formatDate(match.createdAt)}</span>
                  </div>
                  <div className="match-detail">
                    <span className="label">Status:</span>
                    <span className={`status ${match.isRevealed ? 'revealed' : 'pending'}`}>
                      {match.isRevealed ? 'Revealed' : 'Pending'}
                    </span>
                  </div>
                </div>
                
                {!match.isRevealed && match.user2.toLowerCase() === account?.toLowerCase() && (
                  <button
                    onClick={() => handleAcceptMatch(match.id)}
                    className="accept-match-btn"
                  >
                    Accept Match
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchManagement;