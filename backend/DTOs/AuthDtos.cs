public record RegisterPharmacistDto(string Email, string Password, string FullName, string? Phone);
public record RegisterOwnerDto(string Email, string Password, string FullName, string? Phone);
public record LoginDto(string Email, string Password, string? Role = null);
public record AuthResponseDto(string Token, string Role, int UserId, string FullName, string? RefreshToken = null);
public record RefreshRequestDto(string AccessToken, string RefreshToken);
