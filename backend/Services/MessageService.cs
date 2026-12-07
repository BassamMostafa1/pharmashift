using Microsoft.EntityFrameworkCore;
using PharmaShift.API.Data;
using PharmaShift.API.DTOs;
using PharmaShift.API.Models;
using Microsoft.AspNetCore.SignalR;
using PharmaShift.API.Hubs;

namespace PharmaShift.API.Services;

// Service for shift-based messaging and chat history between users
public interface IMessageService
{
    Task<List<ConversationDto>> GetConversationsAsync(int userId);
    Task<List<MessageResponseDto>?> GetMessagesAsync(int applicationId, int userId);
    Task<MessageResponseDto?> SendAsync(int senderUserId, SendMessageDto dto);
    Task MarkReadAsync(int applicationId, int userId);
}

public class MessageService(AppDbContext db, IHubContext<ChatHub> hubContext) : IMessageService
{
    public async Task<List<ConversationDto>> GetConversationsAsync(int userId)
    {
        // Find all applications where user is either the pharmacist or the pharmacy owner
        var pharmacist = await db.Pharmacists.FirstOrDefaultAsync(p => p.UserId == userId);
        var owner      = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == userId);

        IQueryable<ShiftApplication> query = db.ShiftApplications
            .Include(a => a.Shift).ThenInclude(s => s.Pharmacy).ThenInclude(p => p.Owner)
            .Include(a => a.Pharmacist).ThenInclude(p => p.User)
            .Include(a => a.Messages);

        if (pharmacist is not null)
            query = query.Where(a => a.PharmacistId == pharmacist.PharmacistId);
        else if (owner is not null)
            query = query.Where(a => a.Shift.Pharmacy.OwnerId == owner.OwnerId);
        else
            return [];

        var apps = await query.OrderByDescending(a => a.UpdatedAt).ToListAsync();

        return apps.Select(a =>
        {
            var unread = a.Messages.Count(m => !m.IsRead && m.SenderUserId != userId);
            var otherName = pharmacist is not null
                ? a.Shift.Pharmacy?.Name ?? "Pharmacy"
                : a.Pharmacist?.FullName ?? "Pharmacist";
            var shiftInfo = $"{a.Shift.ShiftDate:MMM dd} · {a.Shift.StartTime:HH:mm}–{a.Shift.EndTime:HH:mm}";
            var otherUserId = pharmacist is not null
                ? a.Shift.Pharmacy?.Owner?.UserId ?? 0
                : a.Pharmacist?.UserId ?? 0;

            var lat = pharmacist is not null ? a.Shift.Pharmacy?.Latitude : a.Pharmacist?.Latitude;
            var lng = pharmacist is not null ? a.Shift.Pharmacy?.Longitude : a.Pharmacist?.Longitude;

            return new ConversationDto(
                a.ApplicationId, a.ShiftId, otherUserId, a.Status, otherName, shiftInfo, unread,
                a.Messages.OrderBy(m => m.SentAt).Select(ToMsgDto).ToList(),
                lat, lng);
        }).ToList();
    }

    public async Task<List<MessageResponseDto>?> GetMessagesAsync(int applicationId, int userId)
    {
        var app = await db.ShiftApplications
            .Include(a => a.Shift).ThenInclude(s => s.Pharmacy).ThenInclude(p => p.Owner)
            .Include(a => a.Pharmacist)
            .Include(a => a.Messages)
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId);

        if (app is null) return null;

        // Check access: must be the pharmacist or the pharmacy owner
        var pharmacist = await db.Pharmacists.FirstOrDefaultAsync(p => p.UserId == userId);
        var owner      = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == userId);

        bool isPharmacist = pharmacist?.PharmacistId == app.PharmacistId;
        bool isOwner      = owner?.OwnerId == app.Shift.Pharmacy?.OwnerId;

        if (!isPharmacist && !isOwner) return null;

        return app.Messages.OrderBy(m => m.SentAt).Select(ToMsgDto).ToList();
    }

    public async Task<MessageResponseDto?> SendAsync(int senderUserId, SendMessageDto dto)
    {
        ShiftApplication? app = null;

        if (dto.ApplicationId.HasValue)
        {
            app = await db.ShiftApplications
                .Include(a => a.Shift).ThenInclude(s => s.Pharmacy)
                .Include(a => a.Pharmacist)
                .FirstOrDefaultAsync(a => a.ApplicationId == dto.ApplicationId);
        }
        else if (dto.ShiftId.HasValue && dto.ReceiverId.HasValue)
        {
            // Find application involving both sender and receiver for this shift
            app = await db.ShiftApplications
                .Include(a => a.Shift).ThenInclude(s => s.Pharmacy)
                .Include(a => a.Pharmacist)
                .FirstOrDefaultAsync(a => a.ShiftId == dto.ShiftId && 
                    ((a.Pharmacist.UserId == senderUserId && a.Shift.Pharmacy.Owner.UserId == dto.ReceiverId) ||
                     (a.Pharmacist.UserId == dto.ReceiverId && a.Shift.Pharmacy.Owner.UserId == senderUserId)));
        }

        if (app is null) throw new InvalidOperationException("Shift application not found.");

        // Chat unlocks for Invited, Applied, Confirmed, and Completed
        if (app.Status != "Invited" && app.Status != "Applied" && 
            app.Status != "Confirmed" && app.Status != "Completed") 
            throw new InvalidOperationException("Chat is only available for active applications or invites.");

        // Verify sender is part of this application
        var pharmacist = await db.Pharmacists.FirstOrDefaultAsync(p => p.UserId == senderUserId);
        var owner      = await db.PharmacyOwners.FirstOrDefaultAsync(o => o.UserId == senderUserId);
        bool isPharmacist = pharmacist?.PharmacistId == app.PharmacistId;
        bool isOwner      = owner?.OwnerId == app.Shift.Pharmacy?.OwnerId;

        if (!isPharmacist && !isOwner) 
            throw new InvalidOperationException("You are not authorized to send messages in this shift.");

        var msg = new Message
        {
            ApplicationId = app.ApplicationId,
            SenderUserId  = senderUserId,
            MessageType   = dto.MessageType,
            Content       = dto.Content,
            ImageUrl      = dto.ImageUrl
        };

        db.Messages.Add(msg);
        await db.SaveChangesAsync();
        
        var msgDto = ToMsgDto(msg);
        await hubContext.Clients.Group($"shift-{app.ShiftId}").SendAsync("ReceiveMessage", msgDto);
        
        return msgDto;
    }

    public async Task MarkReadAsync(int applicationId, int userId)
    {
        var msgs = await db.Messages
            .Where(m => m.ApplicationId == applicationId && m.SenderUserId != userId && !m.IsRead)
            .ToListAsync();
        msgs.ForEach(m => m.IsRead = true);
        await db.SaveChangesAsync();
    }

    private static MessageResponseDto ToMsgDto(Message m) => new(
        m.MessageId, m.ApplicationId, m.SenderUserId,
        m.MessageType, m.Content, m.ImageUrl,
        m.IsRead, m.SentAt.ToString("yyyy-MM-dd HH:mm:ss"));
}
