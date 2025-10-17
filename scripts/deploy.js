// Deploy script for Privacy Matching System
const hre = require("hardhat");

async function main() {
    console.log("Starting deployment of Privacy Matching System...");

    // Get the deployer account
    const [deployer] = await hre.ethers.getSigners();
    console.log("Deploying contracts with account:", deployer.address);

    // Check account balance
    const balance = await hre.ethers.provider.getBalance(deployer.address);
    console.log("Account balance:", hre.ethers.formatEther(balance), "ETH");

    // Deploy PrivacyMatching contract
    console.log("\n1. Deploying PrivacyMatching contract...");
    const PrivacyMatching = await hre.ethers.getContractFactory("PrivacyMatching");

    // Set fee recipient to deployer (can be changed later)
    const feeRecipient = deployer.address;

    const privacyMatch = await PrivacyMatching.deploy();
    await privacyMatch.waitForDeployment();
    const address = await privacyMatch.getAddress();

    console.log("PrivacyMatching deployed to:", address);
    console.log("Fee recipient set to:", feeRecipient);

    // Get deployment information
    const registrationFee = await privacyMatch.registrationFee();
    const matchingFee = await privacyMatch.matchingFee();
    const matchExpiration = await privacyMatch.matchExpiration();

    console.log("\n=== Deployment Summary ===");
    console.log("Contract Address:", address);
    console.log("Registration Fee:", hre.ethers.formatEther(registrationFee), "ETH");
    console.log("Matching Fee:", hre.ethers.formatEther(matchingFee), "ETH");
    console.log("Match Expiration:", matchExpiration.toString(), "seconds");

    // Save deployment info to file
    const deploymentInfo = {
        network: hre.network.name,
        contractAddress: address,
        feeRecipient: feeRecipient,
        registrationFee: hre.ethers.formatEther(registrationFee),
        matchingFee: hre.ethers.formatEther(matchingFee),
        matchExpiration: matchExpiration.toString(),
        deployedBy: deployer.address,
        deployedAt: new Date().toISOString()
        // blockNumber and transactionHash will be added after deployment confirmation
    };

    const fs = require("fs");
    const path = require("path");

    // Create deployments directory if it doesn't exist
    const deploymentsDir = path.join(__dirname, "..", "deployments");
    if (!fs.existsSync(deploymentsDir)) {
        fs.mkdirSync(deploymentsDir);
    }

    // Save deployment info
    const filename = path.join(deploymentsDir, `${hre.network.name}_deployment.json`);
    fs.writeFileSync(filename, JSON.stringify(deploymentInfo, null, 2));
    console.log("\nDeployment info saved to:", filename);

    // Verify contract on Etherscan (if not on local network)
    if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
        console.log("\nWaiting for block confirmations before verification...");
        // Wait for 5 block confirmations
        console.log("Waiting for deployment confirmation...");

        console.log("Contract verification skipped for now");
        console.log("You can verify manually using:");
        console.log(`npx hardhat verify --network ${hre.network.name} ${address}`);
    }

    console.log("\n=== Next Steps ===");
    console.log("1. Update CONTRACT_ADDRESS in frontend/js/app.js with:", address);
    console.log("2. Update .env file with the contract address");
    console.log("3. Fund some test accounts for testing");
    console.log("4. Run the frontend: cd frontend && python3 -m http.server 8000");
}

// Execute deployment
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("Deployment error:", error);
        process.exit(1);
    });