// lib/presentation/widgets/season_list.dart
import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/common/constants.dart';
import 'package:ditonton/domain/entities/season.dart';
import 'package:flutter/material.dart';

class SeasonList extends StatelessWidget {
  final List<Season> seasons;

  /// Optional callback:
  /// - kalau mau navigate / fetch season detail, isi callback ini
  final void Function(Season season)? onTap;

  const SeasonList({
    super.key,
    required this.seasons,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    if (seasons.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Seasons', style: kHeading6),
        const SizedBox(height: 8),
        ListView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: seasons.length,
          itemBuilder: (context, index) {
            final season = seasons[index];

            final name = (season.name ?? '-').trim().isEmpty
                ? '-'
                : (season.name ?? '-');
            final overview = (season.overview ?? '-').trim().isEmpty
                ? '-'
                : (season.overview ?? '-');
            final posterPath = season.posterPath; // String?
            final meta = _metaText(season);

            return Card(
              margin: const EdgeInsets.symmetric(vertical: 6),
              child: InkWell(
                onTap: onTap == null ? null : () => onTap!(season),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      ClipRRect(
                        borderRadius: const BorderRadius.all(
                          Radius.circular(8),
                        ),
                        child: _SeasonPoster(posterPath: posterPath),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              name,
                              style: kHeading6,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                            const SizedBox(height: 6),
                            Text(
                              meta,
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                            const SizedBox(height: 10),
                            Text(
                              overview,
                              maxLines: 4,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ),
                      ),
                      if (onTap != null) ...[
                        const SizedBox(width: 8),
                        const Icon(Icons.chevron_right),
                      ],
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ],
    );
  }

  String _metaText(Season season) {
    final parts = <String>[];

    // seasonNumber & episodeCount biasanya int non-nullable
    parts.add('Season ${season.seasonNumber}');
    parts.add('${season.episodeCount} eps');

    final air = (season.airDate ?? '').trim();
    if (air.isNotEmpty) parts.add(air);

    return parts.join(' • ');
  }
}

class _SeasonPoster extends StatelessWidget {
  final String? posterPath;

  const _SeasonPoster({required this.posterPath});

  @override
  Widget build(BuildContext context) {
    final path = (posterPath ?? '').trim();

    if (path.isEmpty) {
      return Container(
        width: 90,
        height: 130,
        color: Colors.black12,
        child: const Icon(Icons.tv),
      );
    }

    return CachedNetworkImage(
      imageUrl: '$baseImageUrl$path',
      width: 90,
      height: 130,
      fit: BoxFit.cover,
      placeholder: (context, url) => const SizedBox(
        width: 90,
        height: 130,
        child: Center(child: CircularProgressIndicator()),
      ),
      errorWidget: (context, url, error) => Container(
        width: 90,
        height: 130,
        color: Colors.black12,
        child: const Icon(Icons.tv),
      ),
    );
  }
}
