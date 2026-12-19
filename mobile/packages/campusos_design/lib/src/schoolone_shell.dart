import 'package:flutter/material.dart';

import 'schoolone_palette.dart';
import 'schoolone_widgets.dart';

/// Gradient rounded hero header with menu, greeting, notification bell, avatar & floating search.
class SchoolOneHeroHeader extends StatelessWidget {
  const SchoolOneHeroHeader({
    super.key,
    required this.portalTitle,
    required this.greetingName,
    required this.subtitle,
    required this.userName,
    required this.unreadCount,
    required this.onOpenDrawer,
    required this.onOpenNotifications,
    required this.onOpenAccount,
    this.onSearchChanged,
    this.onSearchSubmitted,
    this.searchHint = 'Search anything...',
  });

  final String portalTitle;
  final String greetingName;
  final String subtitle;
  final String userName;
  final int unreadCount;
  final VoidCallback onOpenDrawer;
  final VoidCallback onOpenNotifications;
  final VoidCallback onOpenAccount;
  final ValueChanged<String>? onSearchChanged;
  final ValueChanged<String>? onSearchSubmitted;
  final String searchHint;

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top;
    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        gradient: SchoolOneColors.heroGradient,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(26)),
        boxShadow: [
          BoxShadow(
            color: Color(0x383C32BE),
            blurRadius: 20,
            offset: Offset(0, 8),
          ),
        ],
      ),
      child: Stack(
        children: [
          Positioned(
            top: -80,
            right: -60,
            child: Container(
              width: 210,
              height: 210,
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.09),
                shape: BoxShape.circle,
              ),
            ),
          ),
          Positioned(
            bottom: -70,
            left: -45,
            child: Container(
              width: 170,
              height: 170,
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.07),
                shape: BoxShape.circle,
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(16, topPad + 12, 16, 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Semantics(
                      button: true,
                      label: 'Open navigation menu',
                      child: InkWell(
                        onTap: onOpenDrawer,
                        borderRadius: BorderRadius.circular(12),
                        child: const SizedBox(
                          width: 44,
                          height: 44,
                          child: Icon(Icons.menu_rounded, color: Colors.white, size: 28),
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            portalTitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              letterSpacing: -0.3,
                            ),
                          ),
                          Text(
                            'Hello, $greetingName 👋',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          Text(
                            subtitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: Colors.white.withValues(alpha: 0.88),
                              fontSize: 11.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                    _BellButton(
                      unreadCount: unreadCount,
                      onPressed: onOpenNotifications,
                    ),
                    const SizedBox(width: 8),
                    Semantics(
                      button: true,
                      label: 'Open account profile',
                      child: InkWell(
                        onTap: onOpenAccount,
                        borderRadius: BorderRadius.circular(24),
                        child: SchoolOneAvatar(name: userName, size: 42, inverted: true),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Container(
                  height: 48,
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(15),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x3617145A),
                        blurRadius: 18,
                        offset: Offset(0, 8),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.search_rounded, color: Color(0xFF5B5BEA), size: 21),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          onChanged: onSearchChanged,
                          onSubmitted: onSearchSubmitted,
                          style: const TextStyle(fontSize: 14.5, color: Color(0xFF111827)),
                          decoration: InputDecoration(
                            isCollapsed: true,
                            filled: false,
                            hintText: searchHint,
                            hintStyle: const TextStyle(color: Color(0xFF6B7280)),
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _BellButton extends StatelessWidget {
  const _BellButton({required this.unreadCount, required this.onPressed});
  final int unreadCount;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Notifications, $unreadCount unread',
      child: InkWell(
        onTap: onPressed,
        borderRadius: BorderRadius.circular(13),
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.16),
                borderRadius: BorderRadius.circular(13),
              ),
              child: const Icon(Icons.notifications_outlined, color: Colors.white, size: 21),
            ),
            if (unreadCount > 0)
              Positioned(
                top: -4,
                right: -4,
                child: Container(
                  constraints: const BoxConstraints(minWidth: 19, minHeight: 19),
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: SchoolOneColors.bellDot,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Colors.white, width: 1.8),
                  ),
                  child: Text(
                    unreadCount > 99 ? '99+' : '$unreadCount',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Inner screen gradient app bar matching SchoolOne APK screens.
class SchoolOneInnerAppBar extends StatelessWidget {
  const SchoolOneInnerAppBar({
    super.key,
    required this.title,
    required this.subtitle,
    required this.userName,
    required this.unreadCount,
    required this.onBack,
    required this.onOpenNotifications,
    required this.onOpenAccount,
  });

  final String title;
  final String subtitle;
  final String userName;
  final int unreadCount;
  final VoidCallback onBack;
  final VoidCallback onOpenNotifications;
  final VoidCallback onOpenAccount;

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top;
    return Container(
      padding: EdgeInsets.fromLTRB(12, topPad + 8, 12, 12),
      decoration: const BoxDecoration(
        gradient: SchoolOneColors.heroGradient,
        boxShadow: [
          BoxShadow(color: Color(0x334F46E5), blurRadius: 10, offset: Offset(0, 2)),
        ],
      ),
      child: Row(
        children: [
          Tooltip(
            message: 'Back',
            child: Semantics(
              button: true,
              label: 'Back',
              child: InkWell(
                onTap: onBack,
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.chevron_left_rounded, color: Colors.white, size: 24),
                ),
              ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                Text(
                  subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.86),
                    fontSize: 11.5,
                  ),
                ),
              ],
            ),
          ),
          _BellButton(unreadCount: unreadCount, onPressed: onOpenNotifications),
          const SizedBox(width: 8),
          InkWell(
            onTap: onOpenAccount,
            borderRadius: BorderRadius.circular(20),
            child: SchoolOneAvatar(name: userName, size: 36, inverted: true),
          ),
        ],
      ),
    );
  }
}

@immutable
class SchoolOneDrawerEntry {
  const SchoolOneDrawerEntry({
    required this.id,
    required this.label,
    required this.icon,
  });

  final String id;
  final String label;
  final IconData icon;
}

/// Slide-out navigation drawer matching SchoolOne APK aesthetics.
class SchoolOneDrawer extends StatelessWidget {
  const SchoolOneDrawer({
    super.key,
    required this.userName,
    required this.userTitle,
    required this.roleLabel,
    required this.activeId,
    required this.sectionTitle,
    required this.entries,
    required this.syncStatus,
    required this.onSelect,
    required this.onSwitchAccount,
    this.onSecondaryAction,
    this.secondaryActionLabel = 'Language',
    this.secondaryActionIcon = Icons.translate_outlined,
  });

  final String userName;
  final String userTitle;
  final String roleLabel;
  final String activeId;
  final String sectionTitle;
  final List<SchoolOneDrawerEntry> entries;
  final String syncStatus;
  final ValueChanged<String> onSelect;
  final VoidCallback onSwitchAccount;
  final VoidCallback? onSecondaryAction;
  final String secondaryActionLabel;
  final IconData secondaryActionIcon;

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top;
    final bottomPad = MediaQuery.of(context).padding.bottom;
    return Drawer(
      width: 312,
      backgroundColor: Colors.white,
      child: Column(
        children: [
          Container(
            width: double.infinity,
            padding: EdgeInsets.fromLTRB(16, topPad + 18, 16, 18),
            decoration: const BoxDecoration(gradient: SchoolOneColors.heroGradient),
            child: Row(
              children: [
                SchoolOneAvatar(name: userName, size: 58, inverted: true),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        userName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        userTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(color: Colors.white.withValues(alpha: 0.9), fontSize: 12),
                      ),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.22),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          roleLabel,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              children: [
                const SchoolOneSubSectionLabel('Menu'),
                _DrawerTile(
                  icon: Icons.home_outlined,
                  label: 'Home',
                  selected: activeId == 'dashboard',
                  onTap: () => onSelect('dashboard'),
                ),
                _DrawerTile(
                  icon: Icons.calendar_today_outlined,
                  label: 'Calendar & Events',
                  selected: activeId == 'calendar',
                  onTap: () => onSelect('calendar'),
                ),
                _DrawerTile(
                  icon: Icons.search_rounded,
                  label: 'Search',
                  selected: activeId == 'search',
                  onTap: () => onSelect('search'),
                ),
                _DrawerTile(
                  icon: Icons.notifications_outlined,
                  label: 'Notifications',
                  selected: activeId == 'notifications',
                  onTap: () => onSelect('notifications'),
                ),
                SchoolOneSubSectionLabel(sectionTitle),
                ...entries.map(
                  (e) => _DrawerTile(
                    icon: e.icon,
                    label: e.label,
                    selected: activeId == e.id,
                    onTap: () => onSelect(e.id),
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: EdgeInsets.fromLTRB(12, 10, 12, bottomPad + 10),
            decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: Color(0xFFECEEF4))),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.cloud_outlined, size: 15, color: SchoolOneColors.muted),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        'Cloud: $syncStatus',
                        style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: onSwitchAccount,
                        icon: const Icon(Icons.logout_rounded, size: 16),
                        label: const Text('Account', style: TextStyle(fontSize: 12.5)),
                      ),
                    ),
                    if (onSecondaryAction != null) ...[
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: onSecondaryAction,
                          icon: Icon(secondaryActionIcon, size: 16),
                          label: Text(secondaryActionLabel, style: const TextStyle(fontSize: 12.5)),
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DrawerTile extends StatelessWidget {
  const _DrawerTile({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: Material(
        color: selected ? SchoolOneColors.brandSoft : Colors.transparent,
        borderRadius: BorderRadius.circular(12),
        child: ListTile(
          dense: true,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          leading: Icon(
            icon,
            size: 20,
            color: selected ? SchoolOneColors.brand : const Color(0xFF6D5EF8),
          ),
          title: Text(
            label,
            style: TextStyle(
              fontSize: 14,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
              color: selected ? SchoolOneColors.brand : const Color(0xFF1F2937),
            ),
          ),
          onTap: onTap,
        ),
      ),
    );
  }
}

/// Clean 4-tab SchoolOne bottom bar: Home | Calendar | Messages (badge) | More.
class SchoolOneBottomNav extends StatelessWidget {
  const SchoolOneBottomNav({
    super.key,
    required this.activeTab,
    required this.unreadCount,
    required this.onHome,
    required this.onCalendar,
    required this.onMessages,
    required this.onMore,
    this.homeLabel = 'Home',
    this.calendarLabel = 'Calendar',
    this.messagesLabel = 'Messages',
    this.moreLabel = 'More',
  });

  final int activeTab;
  final int unreadCount;
  final VoidCallback onHome;
  final VoidCallback onCalendar;
  final VoidCallback onMessages;
  final VoidCallback onMore;
  final String homeLabel;
  final String calendarLabel;
  final String messagesLabel;
  final String moreLabel;

  @override
  Widget build(BuildContext context) {
    final bottomPad = MediaQuery.of(context).padding.bottom;
    return Container(
      padding: EdgeInsets.fromLTRB(4, 6, 4, bottomPad + 6),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: Color(0xFFECEEF4))),
        boxShadow: [
          BoxShadow(color: Color(0x12111827), blurRadius: 16, offset: Offset(0, -4)),
        ],
      ),
      child: Row(
        children: [
          _BottomItem(
            icon: Icons.home_outlined,
            activeIcon: Icons.home_rounded,
            label: homeLabel,
            active: activeTab == 0,
            onTap: onHome,
          ),
          _BottomItem(
            icon: Icons.calendar_today_outlined,
            activeIcon: Icons.calendar_month_rounded,
            label: calendarLabel,
            active: activeTab == 1,
            onTap: onCalendar,
          ),
          _BottomItem(
            icon: Icons.chat_bubble_outline_rounded,
            activeIcon: Icons.chat_bubble_rounded,
            label: messagesLabel,
            active: activeTab == 2,
            badgeCount: unreadCount,
            onTap: onMessages,
          ),
          _BottomItem(
            icon: Icons.grid_view_outlined,
            activeIcon: Icons.grid_view_rounded,
            label: moreLabel,
            active: activeTab == 3,
            onTap: onMore,
          ),
        ],
      ),
    );
  }
}

class _BottomItem extends StatelessWidget {
  const _BottomItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.active,
    required this.onTap,
    this.badgeCount = 0,
  });

  final IconData icon;
  final IconData activeIcon;
  final String label;
  final bool active;
  final VoidCallback onTap;
  final int badgeCount;

  @override
  Widget build(BuildContext context) {
    final color = active ? SchoolOneColors.brand : const Color(0xFF5D6678);
    return Expanded(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Stack(
                clipBehavior: Clip.none,
                children: [
                  Icon(active ? activeIcon : icon, color: color, size: 22),
                  if (badgeCount > 0)
                    Positioned(
                      top: -5,
                      right: -10,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                        decoration: BoxDecoration(
                          color: SchoolOneColors.bellDot,
                          borderRadius: BorderRadius.circular(9),
                          border: Border.all(color: Colors.white, width: 1.5),
                        ),
                        child: Text(
                          badgeCount > 9 ? '9+' : '$badgeCount',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 3),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: active ? FontWeight.w800 : FontWeight.w600,
                  color: color,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
