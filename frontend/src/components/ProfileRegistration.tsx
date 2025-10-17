import React, { useState } from 'react';
import { useContract } from '../hooks/useContract';
import { useWallet } from '../hooks/useWallet';
import './ProfileRegistration.css';

interface ProfileFormData {
  privateData: string;
  attribute1: number;
  attribute2: number;
  attribute3: number;
}

const ProfileRegistration: React.FC = () => {
  const { signer, isConnected } = useWallet();
  const { contract, registrationFee, registerProfile } = useContract(signer);
  
  const [formData, setFormData] = useState<ProfileFormData>({
    privateData: '',
    attribute1: 0,
    attribute2: 0,
    attribute3: 0,
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    
    if (name === 'privateData') {
      setFormData(prev => ({ ...prev, [name]: value }));
    } else {
      // For numeric attributes, ensure values are within valid range
      const numValue = Math.max(0, Math.min(100, parseInt(value) || 0));
      setFormData(prev => ({ ...prev, [name]: numValue }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isConnected || !contract) {
      setError('Please connect your wallet first');
      return;
    }

    if (!formData.privateData.trim()) {
      setError('Please enter private data');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const tx = await registerProfile(
        formData.privateData,
        formData.attribute1,
        formData.attribute2,
        formData.attribute3
      );

      setSuccess('Registration transaction submitted, waiting for confirmation...');
      
      // 等待交易确认
      await tx.wait();
      
      setSuccess('Profile registration successful!');
      
      // 重置表单
      setFormData({
        privateData: '',
        attribute1: 0,
        attribute2: 0,
        attribute3: 0,
      });
      
    } catch (error: any) {
      console.error('Registration failed:', error);
      setError(error.message || 'Registration failed, please try again');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="profile-registration">
        <div className="not-connected">
          <h3>Please connect your wallet first</h3>
          <p>You need to connect your wallet to register a user profile</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-registration">
      <div className="registration-header">
        <h2>Register User Profile</h2>
        <p>Create your privacy matching profile</p>
      </div>

      {registrationFee && (
        <div className="fee-info">
          <span className="fee-label">Registration Fee:</span>
          <span className="fee-amount">{registrationFee} ETH</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="registration-form">
        <div className="form-group">
          <label htmlFor="privateData">Private Data</label>
          <textarea
            id="privateData"
            name="privateData"
            value={formData.privateData}
            onChange={handleInputChange}
            placeholder="Enter your private information (will be encrypted and stored)"
            rows={4}
            required
          />
          <small className="form-help">
            This information will be hashed and encrypted before being stored on the blockchain for matching calculations
          </small>
        </div>

        <div className="attributes-section">
          <h3>Public Attributes (0-100)</h3>
          <p className="attributes-help">
            These attributes will be used to calculate matching scores. Users with closer values will have higher compatibility
          </p>
          
          <div className="attributes-grid">
            <div className="form-group">
              <label htmlFor="attribute1">Attribute 1</label>
              <input
                type="number"
                id="attribute1"
                name="attribute1"
                value={formData.attribute1}
                onChange={handleInputChange}
                min="0"
                max="100"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="attribute2">Attribute 2</label>
              <input
                type="number"
                id="attribute2"
                name="attribute2"
                value={formData.attribute2}
                onChange={handleInputChange}
                min="0"
                max="100"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="attribute3">Attribute 3</label>
              <input
                type="number"
                id="attribute3"
                name="attribute3"
                value={formData.attribute3}
                onChange={handleInputChange}
                min="0"
                max="100"
                required
              />
            </div>
          </div>
        </div>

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

        <button
          type="submit"
          disabled={isSubmitting || !contract}
          className="submit-button"
        >
          {isSubmitting ? 'Registering...' : `Register Profile ${registrationFee ? `(${registrationFee} ETH)` : ''}`}
        </button>
      </form>
    </div>
  );
};

export default ProfileRegistration;