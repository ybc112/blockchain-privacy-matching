const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Privacy Matching System", function () {
    let privacyMatch;
    let owner;
    let user1;
    let user2;
    let user3;
    let feeRecipient;

    beforeEach(async function () {
        // Get test accounts
        [owner, user1, user2, user3, feeRecipient] = await ethers.getSigners();

        // Deploy contract
        const PrivacyMatchingSystem = await ethers.getContractFactory("PrivacyMatchingSystem");
        privacyMatch = await PrivacyMatchingSystem.deploy(feeRecipient.address);
        await privacyMatch.deployed();
    });

    describe("Deployment", function () {
        it("Should set the correct fee recipient", async function () {
            expect(await privacyMatch.feeRecipient()).to.equal(feeRecipient.address);
        });

        it("Should have correct initial fees", async function () {
            const regFee = await privacyMatch.registrationFee();
            const matchFee = await privacyMatch.matchingFee();

            expect(regFee).to.equal(ethers.utils.parseEther("0.001"));
            expect(matchFee).to.equal(ethers.utils.parseEther("0.0005"));
        });

        it("Should have correct match expiration", async function () {
            const expiration = await privacyMatch.matchExpiration();
            expect(expiration).to.equal(7 * 24 * 60 * 60); // 7 days
        });
    });

    describe("Profile Registration", function () {
        it("Should allow users to register a profile with correct fee", async function () {
            const registrationFee = await privacyMatch.registrationFee();

            // Create mock encrypted data (in production, this would use FHEVM)
            const encryptedData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)), // attr1
                ethers.utils.hexlify(ethers.utils.randomBytes(32)), // attr2
                ethers.utils.hexlify(ethers.utils.randomBytes(32)), // attr3
                ethers.utils.hexlify(ethers.utils.randomBytes(16)), // catA
                ethers.utils.hexlify(ethers.utils.randomBytes(16)), // catB
                ethers.utils.hexlify(ethers.utils.randomBytes(16))  // catC
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            await expect(
                privacyMatch.connect(user1).registerProfile(
                    encryptedData,
                    inputProof,
                    { value: registrationFee }
                )
            ).to.emit(privacyMatch, "ProfileRegistered")
              .withArgs(user1.address, await ethers.provider.getBlock("latest").then(b => b.timestamp));

            // Check total profiles count
            expect(await privacyMatch.totalProfiles()).to.equal(1);
        });

        it("Should reject registration with insufficient fee", async function () {
            const encryptedData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16))
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            await expect(
                privacyMatch.connect(user1).registerProfile(
                    encryptedData,
                    inputProof,
                    { value: ethers.utils.parseEther("0.0001") } // Too low
                )
            ).to.be.revertedWith("Insufficient registration fee");
        });

        it("Should prevent duplicate registration", async function () {
            const registrationFee = await privacyMatch.registrationFee();
            const encryptedData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16))
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            // First registration should succeed
            await privacyMatch.connect(user1).registerProfile(
                encryptedData,
                inputProof,
                { value: registrationFee }
            );

            // Second registration should fail
            await expect(
                privacyMatch.connect(user1).registerProfile(
                    encryptedData,
                    inputProof,
                    { value: registrationFee }
                )
            ).to.be.revertedWith("Profile already exists");
        });
    });

    describe("Matching Criteria", function () {
        beforeEach(async function () {
            // Register a profile first
            const registrationFee = await privacyMatch.registrationFee();
            const encryptedData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16))
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            await privacyMatch.connect(user1).registerProfile(
                encryptedData,
                inputProof,
                { value: registrationFee }
            );
        });

        it("Should allow setting matching criteria", async function () {
            const criteriaData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)), // minAttr1
                ethers.utils.hexlify(ethers.utils.randomBytes(32)), // maxAttr1
                ethers.utils.hexlify(ethers.utils.randomBytes(32)), // minAttr2
                ethers.utils.hexlify(ethers.utils.randomBytes(32)), // maxAttr2
                ethers.utils.hexlify(ethers.utils.randomBytes(16)), // minScore
                ethers.utils.hexlify(ethers.utils.randomBytes(16))  // maxDist
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            await expect(
                privacyMatch.connect(user1).setMatchingCriteria(
                    criteriaData,
                    inputProof
                )
            ).to.emit(privacyMatch, "CriteriaSet")
              .withArgs(user1.address, await ethers.provider.getBlock("latest").then(b => b.timestamp));
        });

        it("Should reject criteria setting without profile", async function () {
            const criteriaData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16))
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            await expect(
                privacyMatch.connect(user2).setMatchingCriteria(
                    criteriaData,
                    inputProof
                )
            ).to.be.revertedWith("Profile does not exist");
        });
    });

    describe("Profile Management", function () {
        beforeEach(async function () {
            // Register profiles for testing
            const registrationFee = await privacyMatch.registrationFee();
            const encryptedData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16))
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            await privacyMatch.connect(user1).registerProfile(
                encryptedData,
                inputProof,
                { value: registrationFee }
            );
        });

        it("Should allow profile deactivation", async function () {
            await privacyMatch.connect(user1).deactivateProfile();

            // Active user count should decrease
            const activeCount = await privacyMatch.getActiveUserCount();
            expect(activeCount).to.equal(0);
        });

        it("Should allow profile reactivation", async function () {
            // Deactivate first
            await privacyMatch.connect(user1).deactivateProfile();

            // Then reactivate
            await privacyMatch.connect(user1).reactivateProfile();

            // Active user count should be back to 1
            const activeCount = await privacyMatch.getActiveUserCount();
            expect(activeCount).to.equal(1);
        });

        it("Should allow profile updates", async function () {
            const newData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16))
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            await expect(
                privacyMatch.connect(user1).updateProfile(
                    newData,
                    inputProof
                )
            ).to.emit(privacyMatch, "ProfileUpdated")
              .withArgs(user1.address, await ethers.provider.getBlock("latest").then(b => b.timestamp));
        });
    });

    describe("Fee Management", function () {
        it("Should allow fee recipient to update fees", async function () {
            const newRegFee = ethers.utils.parseEther("0.002");
            const newMatchFee = ethers.utils.parseEther("0.001");

            await privacyMatch.connect(feeRecipient).updateFees(newRegFee, newMatchFee);

            expect(await privacyMatch.registrationFee()).to.equal(newRegFee);
            expect(await privacyMatch.matchingFee()).to.equal(newMatchFee);
        });

        it("Should reject fee updates from non-recipient", async function () {
            await expect(
                privacyMatch.connect(user1).updateFees(
                    ethers.utils.parseEther("0.002"),
                    ethers.utils.parseEther("0.001")
                )
            ).to.be.revertedWith("Only fee recipient");
        });

        it("Should allow fee recipient change", async function () {
            await privacyMatch.connect(feeRecipient).updateFeeRecipient(user1.address);
            expect(await privacyMatch.feeRecipient()).to.equal(user1.address);
        });
    });

    describe("Statistics", function () {
        it("Should track total profiles correctly", async function () {
            const registrationFee = await privacyMatch.registrationFee();
            const encryptedData = [
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(32)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16)),
                ethers.utils.hexlify(ethers.utils.randomBytes(16))
            ];
            const inputProof = ethers.utils.hexlify(ethers.utils.randomBytes(32));

            // Register multiple users
            await privacyMatch.connect(user1).registerProfile(
                encryptedData,
                inputProof,
                { value: registrationFee }
            );

            await privacyMatch.connect(user2).registerProfile(
                encryptedData,
                inputProof,
                { value: registrationFee }
            );

            await privacyMatch.connect(user3).registerProfile(
                encryptedData,
                inputProof,
                { value: registrationFee }
            );

            expect(await privacyMatch.totalProfiles()).to.equal(3);
            expect(await privacyMatch.getActiveUserCount()).to.equal(3);
        });
    });
});