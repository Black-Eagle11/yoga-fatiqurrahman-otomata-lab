// lib/presentation/widgets/episode_list.dart
import 'package:cached_network_image/cached_network_image.dart';
import 'package:ditonton/common/constants.dart';
import 'package:ditonton/domain/entities/episode.dart';
import 'package:flutter/material.dart';

class EpisodeList extends StatelessWidget {
  final List<Episode> episodes;

  /// Optional callback (misal navigate / play / detail).
  final void Function(Episode episode)? onTap;

  const EpisodeList({
    super.key,
    required this.episodes,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    if (episodes.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Episodes', style: kHeading6),
        const SizedBox(height: 8),
        ListView.separated(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: episodes.length,
          separatorBuilder: (_, __) => const SizedBox(height: 6),
          itemBuilder: (context, index) {
            final ep = episodes[index];

            final name = _safeText(ep.name);
            final overview = _safeText(ep.overview);
            final stillPath = (ep.stillPath ?? '').trim();

            final meta = _metaText(ep);

            return Card(
              child: InkWell(
                onTap: onTap == null ? null : () => onTap!(ep),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      ClipRRect(
                        borderRadius:
                            const BorderRadius.all(Radius.circular(8)),
                        child: _EpisodeStill(stillPath: stillPath),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    name,
                                    style: kHeading6,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                if (onTap != null)
                                  const Icon(Icons.chevron_right),
                              ],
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

  String _safeText(String? value) {
    final v = (value ?? '').trim();
    return v.isEmpty ? '-' : v;
  }

  String _metaText(Episode ep) {
    final parts = <String>[];

    // episodeNumber biasanya int non-nullable
    parts.add('E${ep.episodeNumber}');

    // runtime kadang nullable
    final rt = ep.runtime;
    if (rt != null && rt > 0) parts.add('${rt}m');

    // airDate kadang nullable
    final air = (ep.airDate ?? '').trim();
    if (air.isNotEmpty) parts.add(air);

    // voteAverage kadang nullable
    final va = ep.voteAverage;
    if (va != null) parts.add('⭐ ${va.toStringAsFixed(1)}');

    return parts.join(' • ');
  }
}

class _EpisodeStill extends StatelessWidget {
  final String stillPath;

  const _EpisodeStill({required this.stillPath});

  @override
  Widget build(BuildContext context) {
    if (stillPath.isEmpty) {
      return Container(
        width: 110,
        height: 72,
        color: Colors.black12,
        child: const Icon(Icons.movie),
      );
    }

    return CachedNetworkImage(
      imageUrl: '$baseImageUrl$stillPath',
      width: 110,
      height: 72,
      fit: BoxFit.cover,
      placeholder: (context, url) => const SizedBox(
        width: 110,
        height: 72,
        child: Center(child: CircularProgressIndicator()),
      ),
      errorWidget: (context, url, error) => Container(
        width: 110,
        height: 72,
        color: Colors.black12,
        child: const Icon(Icons.movie),
      ),
    );
  }
}
