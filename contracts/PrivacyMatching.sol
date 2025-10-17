// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

/**
 * @title PrivacyMatching
 * @notice Privacy-focused matching system for demonstration
 * @dev This contract demonstrates privacy-preserving matching logic
 */
contract PrivacyMatching {

    // User profile with hashed attributes for privacy
    struct Profile {
        bytes32 hashedData;      // Hashed user data for privacy
        uint256 attribute1;       // Numeric attribute (could be encrypted off-chain)
        uint256 attribute2;       // Another attribute
        uint256 attribute3;       // Third attribute
        bool isActive;
        uint256 createdAt;
    }

    // Match record
    struct Match {
        address user1;
        address user2;
        uint256 score;
        bool user1Accepted;
        bool user2Accepted;
        bool isRevealed;
        uint256 createdAt;
        uint256 expiresAt;
    }

    // State variables
    mapping(address => Profile) public profiles;
    mapping(bytes32 => Match) public matches;
    mapping(address => bytes32[]) public userMatches;
    mapping(address => mapping(address => bool)) public hasMatched;

    address[] public activeUsers;
    uint256 public totalProfiles;
    uint256 public totalMatches;
    uint256 public matchExpiration = 7 days;

    uint256 public registrationFee = 0.001 ether;
    uint256 public matchingFee = 0.0005 ether;
    address public feeRecipient;

    // Events
    event ProfileCreated(address indexed user, uint256 timestamp);
    event MatchCreated(bytes32 indexed matchId, address indexed user1, address indexed user2);
    event MatchAccepted(bytes32 indexed matchId, address indexed user);
    event MatchRevealed(bytes32 indexed matchId);

    constructor() {
        feeRecipient = msg.sender;
    }

    /**
     * @notice Register user profile with privacy
     * @dev In production, data would be encrypted off-chain before submission
     */
    function registerProfile(
        bytes32 _hashedData,
        uint256 _attr1,
        uint256 _attr2,
        uint256 _attr3
    ) external payable {
        require(msg.value >= registrationFee, "Insufficient fee");
        require(profiles[msg.sender].createdAt == 0, "Profile exists");

        Profile storage profile = profiles[msg.sender];
        profile.hashedData = _hashedData;
        profile.attribute1 = _attr1;
        profile.attribute2 = _attr2;
        profile.attribute3 = _attr3;
        profile.isActive = true;
        profile.createdAt = block.timestamp;

        activeUsers.push(msg.sender);
        totalProfiles++;

        if (msg.value > 0) {
            payable(feeRecipient).transfer(msg.value);
        }

        emit ProfileCreated(msg.sender, block.timestamp);
    }

    /**
     * @notice Calculate match score between two users
     * @dev In FHE version, this would operate on encrypted data
     */
    function calculateScore(address user1, address user2) internal view returns (uint256) {
        Profile storage p1 = profiles[user1];
        Profile storage p2 = profiles[user2];

        // Simple scoring algorithm based on attribute differences
        uint256 diff1 = p1.attribute1 > p2.attribute1 ?
                        p1.attribute1 - p2.attribute1 :
                        p2.attribute1 - p1.attribute1;

        uint256 diff2 = p1.attribute2 > p2.attribute2 ?
                        p1.attribute2 - p2.attribute2 :
                        p2.attribute2 - p1.attribute2;

        uint256 diff3 = p1.attribute3 > p2.attribute3 ?
                        p1.attribute3 - p2.attribute3 :
                        p2.attribute3 - p1.attribute3;

        uint256 totalDiff = diff1 + diff2 + diff3;

        // Score calculation (max 100)
        if (totalDiff > 100) return 0;
        return 100 - totalDiff;
    }

    /**
     * @notice Create match between users
     */
    function createMatch(address targetUser) external payable {
        require(msg.value >= matchingFee, "Insufficient fee");
        require(profiles[msg.sender].createdAt > 0, "Profile not registered");
        require(profiles[targetUser].createdAt > 0, "Target not registered");
        require(msg.sender != targetUser, "Cannot match yourself");
        require(!hasMatched[msg.sender][targetUser], "Already matched");

        bytes32 matchId = keccak256(abi.encodePacked(msg.sender, targetUser, block.timestamp));

        uint256 score = calculateScore(msg.sender, targetUser);

        Match storage newMatch = matches[matchId];
        newMatch.user1 = msg.sender;
        newMatch.user2 = targetUser;
        newMatch.score = score;
        newMatch.user1Accepted = false;
        newMatch.user2Accepted = false;
        newMatch.isRevealed = false;
        newMatch.createdAt = block.timestamp;
        newMatch.expiresAt = block.timestamp + matchExpiration;

        userMatches[msg.sender].push(matchId);
        userMatches[targetUser].push(matchId);

        hasMatched[msg.sender][targetUser] = true;
        hasMatched[targetUser][msg.sender] = true;

        totalMatches++;

        if (msg.value > 0) {
            payable(feeRecipient).transfer(msg.value);
        }

        emit MatchCreated(matchId, msg.sender, targetUser);
    }

    /**
     * @notice Accept a match
     */
    function acceptMatch(bytes32 matchId) external {
        Match storage matchRecord = matches[matchId];
        require(matchRecord.createdAt > 0, "Match not found");
        require(block.timestamp < matchRecord.expiresAt, "Match expired");
        require(
            matchRecord.user1 == msg.sender || matchRecord.user2 == msg.sender,
            "Not your match"
        );

        if (matchRecord.user1 == msg.sender) {
            matchRecord.user1Accepted = true;
        } else {
            matchRecord.user2Accepted = true;
        }

        emit MatchAccepted(matchId, msg.sender);

        // If both accepted, reveal the match
        if (matchRecord.user1Accepted && matchRecord.user2Accepted && !matchRecord.isRevealed) {
            matchRecord.isRevealed = true;
            emit MatchRevealed(matchId);
        }
    }

    /**
     * @notice Get user's matches
     */
    function getUserMatches(address user) external view returns (bytes32[] memory) {
        return userMatches[user];
    }

    /**
     * @notice Get match details
     */
    function getMatch(bytes32 matchId) external view returns (
        address user1,
        address user2,
        uint256 score,
        bool isRevealed,
        uint256 createdAt
    ) {
        Match storage m = matches[matchId];

        // Only show score if match is revealed or user is participant
        bool isParticipant = (m.user1 == msg.sender || m.user2 == msg.sender);

        return (
            m.user1,
            m.user2,
            isParticipant || m.isRevealed ? m.score : 0,
            m.isRevealed,
            m.createdAt
        );
    }

    /**
     * @notice Deactivate profile
     */
    function deactivateProfile() external {
        require(profiles[msg.sender].createdAt > 0, "Profile not found");
        profiles[msg.sender].isActive = false;
    }

    /**
     * @notice Reactivate profile
     */
    function reactivateProfile() external {
        require(profiles[msg.sender].createdAt > 0, "Profile not found");
        profiles[msg.sender].isActive = true;
    }

    /**
     * @notice Update fee recipient (only current recipient)
     */
    function updateFeeRecipient(address newRecipient) external {
        require(msg.sender == feeRecipient, "Only fee recipient");
        feeRecipient = newRecipient;
    }

    /**
     * @notice Get active user count
     */
    function getActiveUserCount() external view returns (uint256) {
        return activeUsers.length;
    }

    /**
     * @notice Get contract statistics
     */
    function getStats() external view returns (
        uint256 profiles,
        uint256 matches,
        uint256 activeCount
    ) {
        return (totalProfiles, totalMatches, activeUsers.length);
    }
}