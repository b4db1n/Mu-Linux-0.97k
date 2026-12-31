#include "Totp.h"

#include <gtest/gtest.h>

#include <array>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>

namespace
{
	constexpr std::array<std::uint8_t, Totp::SecretBytes> kSecret = {
		'1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
		'1', '2', '3', '4', '5', '6', '7', '8', '9', '0'
	};

	std::string FormatCode(int code)
	{
		char buffer[Totp::Digits + 1] = {};
		std::snprintf(buffer, sizeof(buffer), "%06d", code);
		return buffer;
	}
}

TEST(TotpTest, EncodesAndDecodesSecretAsBase32)
{
	char encoded[Totp::SecretChars + 1] = {};
	Totp::EncodeSecret(kSecret.data(), encoded);
	EXPECT_STREQ(encoded, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");

	std::array<std::uint8_t, Totp::SecretBytes> decoded = {};
	ASSERT_TRUE(Totp::DecodeSecret(encoded, decoded.data()));
	EXPECT_EQ(std::memcmp(decoded.data(), kSecret.data(), kSecret.size()), 0);

	std::string lower(encoded);
	for (char& c : lower)
	{
		if (c >= 'A' && c <= 'Z')
		{
			c = static_cast<char>(c - 'A' + 'a');
		}
	}

	std::array<std::uint8_t, Totp::SecretBytes> decodedLower = {};
	EXPECT_TRUE(Totp::DecodeSecret(lower.c_str(), decodedLower.data()));
	EXPECT_EQ(std::memcmp(decodedLower.data(), kSecret.data(), kSecret.size()), 0);

	std::string invalid = encoded;
	invalid[0] = '1';
	std::array<std::uint8_t, Totp::SecretBytes> ignored = {};
	EXPECT_FALSE(Totp::DecodeSecret(invalid.c_str(), ignored.data()));
}

TEST(TotpTest, MatchesRfc6238Sha1Vectors)
{
	struct Vector
	{
		std::uint64_t time;
		int code;
	};

	const Vector vectors[] = {
		{ 59, 287082 },
		{ 1111111109, 81804 },
		{ 1111111111, 50471 },
		{ 1234567890, 5924 },
		{ 2000000000, 279037 },
		{ 20000000000, 353130 },
	};

	for (const Vector& vector : vectors)
	{
		SCOPED_TRACE(vector.time);
		EXPECT_EQ(
			Totp::CodeAt(kSecret.data(), vector.time / Totp::StepSeconds),
			vector.code
		);
	}
}

TEST(TotpTest, VerifiesCurrentAndAdjacentStepsAndRejectsReplays)
{
	constexpr std::uint64_t now = 1111111109;
	constexpr std::uint64_t step = now / Totp::StepSeconds;

	const std::string current = FormatCode(Totp::CodeAt(kSecret.data(), step));
	EXPECT_EQ(Totp::Verify(kSecret.data(), current.c_str(), now, 0), step);

	const std::string previous = FormatCode(Totp::CodeAt(kSecret.data(), step - 1));
	EXPECT_EQ(Totp::Verify(kSecret.data(), previous.c_str(), now, step - 2), step - 1);
	EXPECT_EQ(Totp::Verify(kSecret.data(), previous.c_str(), now, step - 1), 0u);

	const std::string next = FormatCode(Totp::CodeAt(kSecret.data(), step + 1));
	EXPECT_EQ(Totp::Verify(kSecret.data(), next.c_str(), now, step), step + 1);

	const std::string tooNew = FormatCode(Totp::CodeAt(kSecret.data(), step + 2));
	EXPECT_EQ(Totp::Verify(kSecret.data(), tooNew.c_str(), now, 0), 0u);
}

TEST(TotpTest, RejectsMalformedCodes)
{
	constexpr std::uint64_t now = 1111111109;

	EXPECT_EQ(Totp::Verify(kSecret.data(), "12345", now, 0), 0u);
	EXPECT_EQ(Totp::Verify(kSecret.data(), "12345a", now, 0), 0u);
	EXPECT_EQ(Totp::Verify(kSecret.data(), "1234567", now, 0), 0u);
}
